import json
import logging
import re

from groq import Groq

from app.config import settings

groq_client = Groq(api_key=settings.groq_api_key)
logger = logging.getLogger("astriq.llm")

GROQ_MODEL = "llama-3.3-70b-versatile"


def chat(messages: list[dict], system: str) -> str:
    response = groq_client.chat.completions.create(
        model=GROQ_MODEL,
        messages=[{"role": "system", "content": system}, *messages],
    )
    return response.choices[0].message.content


def extract_concepts(text: str) -> list[dict]:
    system = (
        "Extract key concepts from this text. Return a JSON array of "
        '{"name": str, "description": str} objects. Only concepts, no fluff. '
        "Respond with JSON only, no other text."
    )
    response = chat([{"role": "user", "content": text}], system)

    match = re.search(r"\[.*\]", response, re.DOTALL)
    if not match:
        logger.warning("No JSON array found in concept extraction response: %r", response[:200])
        return []
    try:
        return json.loads(match.group(0))
    except json.JSONDecodeError:
        logger.warning("Failed to parse concept extraction JSON: %r", match.group(0)[:200])
        return []
