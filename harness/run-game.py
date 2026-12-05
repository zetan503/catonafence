#!/usr/bin/env python3
"""One-shot streaming runner for the Cat-on-a-Fence bake-off.

Sends the game spec (PROMPT-recreate.md) verbatim to an OpenAI-compatible
endpoint, streams the SSE response, captures reasoning + content deltas,
extracts the HTML artifact, and prints run stats. Stdlib only.

The gateway/vLLM stack emits thinking as delta.reasoning; litellm-style
backends use delta.reasoning_content. Both are handled.

Usage:
  run-game.py --model qwen4-35b-a3b --key-file /tmp/agw.key --out /tmp/run

Outputs in --out:
  <slug>-game.html   extracted artifact
  <slug>-raw.txt     raw content exactly as streamed
  <slug>-reason.txt  reasoning text exactly as streamed
  <slug>-run.json    stats (tokens, wall, finish reason, usage)
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.request


def sse_lines(resp):
    for raw in resp:
        line = raw.decode("utf-8", "replace").rstrip("\n")
        if line.startswith("data:"):
            payload = line[5:].strip()
            if payload == "[DONE]":
                return
            try:
                yield json.loads(payload)
            except json.JSONDecodeError:
                pass


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--model", default="qwen4-35b-a3b")
    ap.add_argument("--url", default="https://api.zetan.cc/v1/chat/completions")
    ap.add_argument("--prompt", default="PROMPT-recreate.md")
    ap.add_argument("--out", default=".")
    ap.add_argument("--max-tokens", type=int, default=200_000)
    ap.add_argument("--key", default=os.environ.get("AGW_KEY", ""))
    ap.add_argument("--key-file", default="")
    args = ap.parse_args()

    key = args.key
    if not key and args.key_file:
        with open(args.key_file) as f:
            key = f.read().strip()
    if not key:
        sys.exit("no api key: set AGW_KEY or --key-file")

    with open(args.prompt, encoding="utf-8") as f:
        prompt = f.read()

    body = json.dumps({
        "model": args.model,
        "stream": True,
        "stream_options": {"include_usage": True},
        "max_tokens": args.max_tokens,
        "messages": [{"role": "user", "content": prompt}],
    }).encode()
    req = urllib.request.Request(args.url, data=body, headers={
        "Authorization": "Bearer " + key,
        "Content-Type": "application/json",
        "Accept": "text/event-stream",
    })

    os.makedirs(args.out, exist_ok=True)
    slug = re.sub(r"[^a-z0-9]+", "-", args.model.lower()).strip("-")

    reasoning, content = [], []
    usage, finish, model_seen = {}, None, args.model
    t0 = time.time()
    first_token_at = None
    last_report = 0.0

    with urllib.request.urlopen(req, timeout=600) as resp:
        for chunk in sse_lines(resp):
            if chunk.get("model"):
                model_seen = chunk["model"]
            if chunk.get("usage"):
                usage = chunk["usage"]
            for choice in chunk.get("choices") or []:
                delta = choice.get("delta") or {}
                if choice.get("finish_reason"):
                    finish = choice["finish_reason"]
                r = delta.get("reasoning") or delta.get("reasoning_content")
                if r:
                    if first_token_at is None:
                        first_token_at = time.time()
                    reasoning.append(r)
                c = delta.get("content")
                if c:
                    if first_token_at is None:
                        first_token_at = time.time()
                    content.append(c)
            now = time.time()
            if now - last_report >= 30:
                last_report = now
                print(f"[{now - t0:7.1f}s] reasoning={sum(map(len, reasoning))}c "
                      f"content={sum(map(len, content))}b finish={finish}", flush=True)

    wall = time.time() - t0
    reasoning_txt = "".join(reasoning)
    content_txt = "".join(content)

    # Extract the HTML artifact: first doctype/html open .. last </html>.
    lo = min((content_txt.lower().find(m) for m in ("<!doctype", "<html")
              if content_txt.lower().find(m) >= 0), default=-1)
    hi = content_txt.rfind("</html>")
    if lo >= 0 and hi > lo:
        artifact = content_txt[lo:hi + len("</html>")]
        extracted = True
    else:
        artifact = content_txt
        extracted = False

    game_path = os.path.join(args.out, f"{slug}-game.html")
    with open(game_path, "w", encoding="utf-8") as f:
        f.write(artifact)
    with open(os.path.join(args.out, f"{slug}-raw.txt"), "w", encoding="utf-8") as f:
        f.write(content_txt)
    with open(os.path.join(args.out, f"{slug}-reason.txt"), "w", encoding="utf-8") as f:
        f.write(reasoning_txt)

    stats = {
        "model": model_seen,
        "finish_reason": finish,
        "wall_s": round(wall, 1),
        "first_token_s": round(first_token_at - t0, 1) if first_token_at else None,
        "reasoning_chars": len(reasoning_txt),
        "content_chars": len(content_txt),
        "artifact_bytes": len(artifact.encode("utf-8")),
        "extracted": extracted,
        "game_path": game_path,
        "usage": usage,
    }
    with open(os.path.join(args.out, f"{slug}-run.json"), "w") as f:
        json.dump(stats, f, indent=2)
    print(json.dumps(stats, indent=2))


if __name__ == "__main__":
    main()