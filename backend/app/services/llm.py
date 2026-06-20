from __future__ import annotations

import json
import logging
import re

import groq
import sympy
from groq import Groq
from sympy.parsing.sympy_parser import implicit_multiplication_application, parse_expr, standard_transformations

from app.config import settings

groq_client = Groq(api_key=settings.groq_api_key, max_retries=5)
logger = logging.getLogger("astriq.llm")

GROQ_MODEL = "llama-3.3-70b-versatile"

_MATH_NAMESPACE = {
    "solve": sympy.solve,
    "diff": sympy.diff,
    "integrate": sympy.integrate,
    "simplify": sympy.simplify,
    "expand": sympy.expand,
    "factor": sympy.factor,
    "limit": sympy.limit,
    "Symbol": sympy.Symbol,
    "symbols": sympy.symbols,
    "Eq": sympy.Eq,
    "Rational": sympy.Rational,
    "pi": sympy.pi,
    "E": sympy.E,
    "oo": sympy.oo,
    "sqrt": sympy.sqrt,
    "sin": sympy.sin,
    "cos": sympy.cos,
    "tan": sympy.tan,
    "log": sympy.log,
    "exp": sympy.exp,
    "Abs": sympy.Abs,
    "factorial": sympy.factorial,
    "gcd": sympy.gcd,
    "lcm": sympy.lcm,
}
for _name in "xyznabckt":
    _MATH_NAMESPACE[_name] = sympy.Symbol(_name)

_MATH_TRANSFORMATIONS = standard_transformations + (implicit_multiplication_application,)

CALCULATOR_TOOL = {
    "type": "function",
    "function": {
        "name": "calculate",
        "description": (
            "Evaluates a math expression or solves an equation using exact symbolic "
            "computation. Always use this for arithmetic, algebra, calculus, or any "
            "numeric computation rather than computing it yourself, to avoid mistakes. "
            "Supports: solve(eq, x), diff(expr, x), integrate(expr, x), simplify(expr), "
            "factor(expr), limit(expr, x, point), plus standard arithmetic and functions "
            "(sqrt, sin, cos, tan, log, exp, pi, E, oo, Rational(a, b))."
        ),
        "parameters": {
            "type": "object",
            "properties": {
                "expression": {
                    "type": "string",
                    "description": "A math expression, e.g. 'solve(x**2 - 4, x)' or 'integrate(sin(x), x)' or '2/3 + 5/7'",
                }
            },
            "required": ["expression"],
        },
    },
}


def _run_calculator(expression: str) -> str:
    try:
        # global_dict left at its default (sympy's own namespace) so internal
        # literal evaluation (Integer, Float, etc.) keeps working; local_dict
        # only adds our convenience functions/symbols on top of that, and
        # neither exposes Python builtins, so arbitrary code execution isn't possible.
        result = parse_expr(
            expression,
            local_dict=_MATH_NAMESPACE,
            transformations=_MATH_TRANSFORMATIONS,
        )
        return str(result)
    except Exception as e:
        return f"Error evaluating expression: {e}"


def _execute_tool_call(tool_call) -> str:
    if tool_call.function.name == "calculate":
        args = json.loads(tool_call.function.arguments)
        return _run_calculator(args.get("expression", ""))
    return f"Unknown tool: {tool_call.function.name}"


def _create_completion(messages: list[dict], tools: list[dict] | None):
    """Groq's native tool-calling for this model occasionally emits malformed
    tool-call syntax that the API rejects with a 400. Retry a couple times,
    then fall back to a plain call without tools rather than failing outright."""
    last_error = None
    for _ in range(3):
        try:
            return groq_client.chat.completions.create(
                model=GROQ_MODEL,
                messages=messages,
                tools=tools,
                tool_choice="auto" if tools else None,
            )
        except groq.BadRequestError as e:
            last_error = e
            logger.warning("Tool-calling completion failed, retrying: %s", e)

    logger.warning("Tool-calling failed after retries; falling back without tools")
    try:
        return groq_client.chat.completions.create(model=GROQ_MODEL, messages=messages)
    except groq.BadRequestError:
        raise last_error


def chat(messages: list[dict], system: str, tools: list[dict] | None = None) -> str:
    full_messages = [{"role": "system", "content": system}, *messages]
    response = _create_completion(full_messages, tools)
    message = response.choices[0].message

    if message.tool_calls:
        full_messages.append(message.model_dump(exclude_none=True))
        for tool_call in message.tool_calls:
            result = _execute_tool_call(tool_call)
            full_messages.append(
                {"role": "tool", "tool_call_id": tool_call.id, "content": result}
            )
        response = _create_completion(full_messages, tools)
        message = response.choices[0].message

    return message.content or "Sorry, I had trouble forming a response there—could you rephrase?"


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


def _strip_code_fence(text: str) -> str:
    text = text.strip()
    match = re.match(r"^```(?:markdown)?\n(.*)\n```$", text, re.DOTALL)
    return match.group(1).strip() if match else text


def generate_outline(topic_name: str, concepts: list[dict]) -> str:
    """Builds a structured markdown study outline from a topic's concepts,
    grouping related ones under headings and noting progress per concept."""
    concept_lines = "\n".join(
        f"- {c['name']} (confidence: {round((c.get('confidence_score') or 0.5) * 100)}%): "
        f"{c.get('description') or ''}"
        for c in concepts
    )
    system = (
        "You write clear, well-organized markdown study outlines. Given a topic name "
        "and its list of concepts (each with a mastery confidence percentage and "
        "description), group related concepts under '##' headings that reflect the "
        "topic's natural structure. Under each heading, list concepts as bullet points "
        "with a short note and their confidence shown as a percentage, e.g. "
        "'- **Concept name** (72%): short note'. Keep it concise and scannable. "
        "Respond with markdown only, no preamble or commentary."
    )
    response = chat(
        [{"role": "user", "content": f"Topic: {topic_name}\n\nConcepts:\n{concept_lines}"}], system
    )
    return _strip_code_fence(response)


def update_outline_after_session(outline: str, concept_name: str, confidence_after: float) -> str:
    """Makes a minimal, surgical update to an existing outline reflecting newly
    demonstrated understanding of one concept, preserving the rest of the structure."""
    system = (
        "You maintain a markdown study outline. The student just demonstrated "
        f"understanding of '{concept_name}', now at {round(confidence_after * 100)}% confidence. "
        "Update only the bullet point(s) for this concept to reflect the new confidence "
        "percentage and, if useful, a brief note on what was understood. Leave every "
        "other part of the outline exactly as it is. Respond with the full updated "
        "markdown outline only, no preamble or commentary."
    )
    response = chat(
        [{"role": "user", "content": f"Current outline:\n\n{outline}"}], system
    )
    return _strip_code_fence(response)


_OUTLINE_BULLET_RE = re.compile(r"\*\*(.+?)\*\*\s*\((\d+)%\)")


def _concept_names_in_outline(outline: str) -> set[str]:
    return {name.strip().lower() for name, _ in _OUTLINE_BULLET_RE.findall(outline)}


def _append_missing_concepts(outline: str, missing: list[dict]) -> str:
    lines = ["\n## Other"]
    for c in missing:
        pct = round((c.get("confidence_score") or 0.5) * 100)
        desc = c.get("description") or ""
        lines.append(f"- **{c['name']}** ({pct}%): {desc}".rstrip(": "))
    return outline.rstrip() + "\n" + "\n".join(lines) + "\n"


def ensure_outline_completeness(outline: str, concepts: list[dict]) -> str:
    """LLM-generated outlines can silently omit concepts. This deterministically
    appends anything missing so the outline always covers every concept in the
    topic, regardless of generation quality."""
    present = _concept_names_in_outline(outline)
    missing = [c for c in concepts if c["name"].strip().lower() not in present]
    if not missing:
        return outline
    logger.warning("Outline generation omitted %d concept(s); appending them", len(missing))
    return _append_missing_concepts(outline, missing)


def reconcile_outline_update(old_outline: str, new_outline: str, concepts: list[dict]) -> str:
    """A 'minimal update' should never delete content. If the LLM's edit dropped
    a concept that was present before, append it back deterministically."""
    old_names = _concept_names_in_outline(old_outline)
    new_names = _concept_names_in_outline(new_outline)
    dropped_names = old_names - new_names
    if not dropped_names:
        return new_outline
    logger.warning("Outline update dropped %d concept(s); restoring them", len(dropped_names))
    dropped_concepts = [c for c in concepts if c["name"].strip().lower() in dropped_names]
    return _append_missing_concepts(new_outline, dropped_concepts)


def classify_topic(text: str, existing_topics: list[str]) -> dict:
    """Decides which topic a note belongs to. Matches an existing topic when the
    content clearly fits one, otherwise proposes a short new topic name."""
    topics_list = ", ".join(existing_topics) if existing_topics else "(none yet)"
    system = (
        "You sort study notes into topics (like course subjects, e.g. Biology, "
        "Chemistry, Linear Algebra). Existing topics: "
        f"{topics_list}. Given the note content, decide which topic it belongs to. "
        "If it clearly fits one of the existing topics, use that topic's exact name. "
        "Otherwise propose a new short topic name (1-3 words, a subject/course name, "
        "not a specific lesson title). "
        'Respond with JSON only: {"topic_name": str, "is_new": bool}.'
    )
    response = chat([{"role": "user", "content": text[:3000]}], system)

    match = re.search(r"\{.*\}", response, re.DOTALL)
    if not match:
        logger.warning("No JSON object found in topic classification response: %r", response[:200])
        return {"topic_name": "General", "is_new": not existing_topics}
    try:
        result = json.loads(match.group(0))
        if not result.get("topic_name"):
            raise ValueError("missing topic_name")
        return result
    except (json.JSONDecodeError, ValueError):
        logger.warning("Failed to parse topic classification JSON: %r", match.group(0)[:200])
        return {"topic_name": "General", "is_new": not existing_topics}
