import fitz  # PyMuPDF
import docx
import io

CHUNK_SIZE = 500  # tokens (approximated as words)
CHUNK_OVERLAP = 50


def _chunk_words(words: list[str]) -> list[str]:
    chunks = []
    step = CHUNK_SIZE - CHUNK_OVERLAP
    for start in range(0, len(words), step):
        chunk = words[start : start + CHUNK_SIZE]
        if not chunk:
            continue
        chunks.append(" ".join(chunk))
        if start + CHUNK_SIZE >= len(words):
            break
    return chunks


def parse_text(text: str) -> list[str]:
    words = text.split()
    return _chunk_words(words)


def parse_pdf(file_bytes: bytes) -> list[str]:
    doc = fitz.open(stream=file_bytes, filetype="pdf")
    full_text = "\n".join(page.get_text() for page in doc)
    doc.close()
    return parse_text(full_text)


def parse_docx(file_bytes: bytes) -> list[str]:
    document = docx.Document(io.BytesIO(file_bytes))
    full_text = "\n".join(p.text for p in document.paragraphs)
    return parse_text(full_text)
