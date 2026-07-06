from __future__ import annotations

import os
import sys
import warnings
from pathlib import Path
from urllib.parse import quote

from dotenv import dotenv_values

warnings.filterwarnings(
    "ignore",
    message="Using `httpx` with `starlette.testclient` is deprecated.*",
    category=Warning,
)

from fastapi.testclient import TestClient

REPO_ROOT = Path(__file__).resolve().parents[1]
BACKEND_ENV = REPO_ROOT / "backend" / ".env"
sys.path.insert(0, str(REPO_ROOT))

from backend.server import app  # noqa: E402


def get_config() -> dict[str, str]:
    file_values = dotenv_values(BACKEND_ENV) if BACKEND_ENV.exists() else {}
    merged = {key: value or "" for key, value in file_values.items()}
    for key, value in os.environ.items():
        if key.startswith(("OPENAI_", "WHATSAPP_", "CORS_", "RESEND_", "SMTP_", "LEAD_")):
            merged[key] = value
    return merged


def mask(value: str) -> str:
    if not value:
        return "missing"
    if len(value) <= 10:
        return "set"
    return f"{value[:4]}...{value[-4:]}"


def main() -> int:
    config = get_config()
    required = [
        "WHATSAPP_ACCESS_TOKEN",
        "WHATSAPP_PHONE_NUMBER_ID",
        "WHATSAPP_VERIFY_TOKEN",
    ]
    recommended = [
        "WHATSAPP_APP_SECRET",
        "OPENAI_API_KEY",
    ]

    print("AIONEX WhatsApp setup")
    print(f"env file: {BACKEND_ENV}")
    print("")

    missing_required = [key for key in required if not config.get(key)]
    for key in required:
        print(f"{key}: {mask(config.get(key, ''))}")
    for key in recommended:
        print(f"{key}: {mask(config.get(key, ''))} (recommended)")

    print("")
    if missing_required:
        print("Missing required values:")
        for key in missing_required:
            print(f"- {key}")
    else:
        token = config["WHATSAPP_VERIFY_TOKEN"]
        client = TestClient(app)
        response = client.get(
            "/api/whatsapp/webhook"
            f"?hub.mode=subscribe&hub.verify_token={quote(token)}&hub.challenge=ok"
        )
        if response.status_code == 200 and response.text == "ok":
            print("Webhook verification endpoint: ok")
        else:
            print(f"Webhook verification endpoint: failed ({response.status_code})")
            return 1

    print("")
    print("Meta callback URL:")
    print("https://aionexnewmitkichat.onrender.com/api/whatsapp/webhook")
    return 1 if missing_required else 0


if __name__ == "__main__":
    raise SystemExit(main())
