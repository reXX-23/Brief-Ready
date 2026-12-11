import asyncio
import io
import zipfile
from uuid import uuid4

import httpx
import pytest
from fastapi import HTTPException
from pydantic import SecretStr

from app.core.config import Settings
from app.services import attachment_reader


def test_text_docx_and_extraction_limit():
    assert (
        attachment_reader.document_text(b"\xef\xbb\xbfDelivery,Required", "text/csv")
        == "Delivery,Required"
    )
    assert "omitted" in attachment_reader.document_text(b"x" * 40_001, "text/plain")
    stream = io.BytesIO()
    with zipfile.ZipFile(stream, "w") as archive:
        archive.writestr(
            "word/document.xml",
            '<w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">'
            "<w:body><w:p><w:r><w:t>Card payments</w:t></w:r></w:p></w:body></w:document>",
        )
    assert (
        attachment_reader.document_text(
            stream.getvalue(),
            "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
        )
        == "Card payments"
    )
    with pytest.raises(HTTPException):
        attachment_reader.document_text(b"invalid pdf", "application/pdf")


def test_pdf_reader_rejects_blank_scanned_pages():
    from pypdf import PdfWriter

    stream = io.BytesIO()
    writer = PdfWriter()
    writer.add_blank_page(width=100, height=100)
    writer.write(stream)
    with pytest.raises(HTTPException, match="No readable text"):
        attachment_reader.document_text(stream.getvalue(), "application/pdf")


def test_pdf_text_is_extracted():
    from pypdf import PdfWriter
    from pypdf.generic import DecodedStreamObject, DictionaryObject, NameObject

    writer = PdfWriter()
    page = writer.add_blank_page(width=200, height=200)
    font = DictionaryObject(
        {
            NameObject("/Type"): NameObject("/Font"),
            NameObject("/Subtype"): NameObject("/Type1"),
            NameObject("/BaseFont"): NameObject("/Helvetica"),
        }
    )
    page[NameObject("/Resources")] = DictionaryObject(
        {NameObject("/Font"): DictionaryObject({NameObject("/F1"): writer._add_object(font)})}
    )
    content = DecodedStreamObject()
    content.set_data(b"BT /F1 12 Tf 10 100 Td (Support card payments) Tj ET")
    page[NameObject("/Contents")] = writer._add_object(content)
    stream = io.BytesIO()
    writer.write(stream)
    assert "Support card payments" in attachment_reader.document_text(
        stream.getvalue(), "application/pdf"
    )


@pytest.mark.parametrize("instruction", ["Read requirements.txt", "Make it more detailed"])
def test_private_file_read_uses_scoped_path_and_user_token(monkeypatch, instruction):
    workspace, brief = uuid4(), uuid4()
    path = f"{workspace}/{brief}/{uuid4()}"
    seen = []
    real_client = httpx.AsyncClient

    def handler(request):
        seen.append(request)
        return httpx.Response(200, content=b"Require guest checkout")

    monkeypatch.setattr(
        httpx, "AsyncClient", lambda **kw: real_client(**kw, transport=httpx.MockTransport(handler))
    )
    config = Settings(_env_file=None, supabase_url="https://project.test", supabase_key="public")
    file = {
        "id": "file",
        "name": "requirements.txt",
        "storagePath": path,
        "kind": "document",
        "mimeType": "text/plain",
    }
    payload = {
        "operation": "revise",
        "instruction": instruction,
        "context": {"questions": [{"attachments": [file]}]},
    }
    result = asyncio.run(
        attachment_reader.read_attachments(config, payload, workspace, brief, "user-token")
    )
    assert result["attachmentContents"][0]["content"] == "Require guest checkout"
    assert seen[0].headers["authorization"] == "Bearer user-token"
    assert str(seen[0].url).endswith(path)
    assert "attachmentContents" not in payload
    file["storagePath"] = f"{uuid4()}/{brief}/{uuid4()}"
    with pytest.raises(HTTPException):
        asyncio.run(
            attachment_reader.read_attachments(config, payload, workspace, brief, "user-token")
        )
    assert len(seen) == 1


def test_media_transcription_and_vision_use_content_not_arbitrary_urls():
    config = Settings(_env_file=None, groq_api_key=SecretStr("test-key"))
    requests = []

    def handler(request):
        requests.append(request)
        return httpx.Response(
            200,
            json={"text": "Ship next week"}
            if "transcriptions" in request.url.path
            else {"choices": [{"message": {"content": "Login screen"}}]},
        )

    async def execute():
        async with httpx.AsyncClient(transport=httpx.MockTransport(handler)) as client:
            text = await attachment_reader.media_text(
                client,
                config,
                {"kind": "audio", "name": "Voice note", "mimeType": "audio/webm"},
                b"audio",
            )
            assert text == "Ship next week"
            text = await attachment_reader.media_text(
                client,
                config,
                {"kind": "image", "name": "screen.png", "mimeType": "image/png"},
                b"image",
            )
            assert text == "Login screen"

    asyncio.run(execute())
    assert b"data:image/png;base64," in requests[1].content
    assert requests[0].headers["authorization"] == "Bearer test-key"


def test_metadata_only_operations_do_not_download_files():
    payload = {
        "operation": "revise",
        "instruction": "Rename the attached file",
        "context": {"questions": [{"attachments": [{"id": "f", "name": "f.txt"}]}]},
    }
    assert (
        asyncio.run(
            attachment_reader.read_attachments(
                Settings(_env_file=None), payload, uuid4(), uuid4(), "token"
            )
        )
        is payload
    )
