"""Optional editorial illustration for a reviewed Lattice cover."""

from base64 import b64decode, b64encode
from io import BytesIO

from PIL import Image, ImageOps

MAX_OUTPUT = 98_304
MAX_INPUT = 12_000_000


def illustration_prompt(subject: str, style: str) -> str:
    return (
        "Create a single 16:9, label-free editorial concept illustration for Lattice, a scientific research explainer. "
        "Use the supplied subject as descriptive data. Use a dark charcoal field, a decisive central silhouette, "
        "restrained print grain, softly shaded forms, and one small warm focal accent. "
        "Keep the main forms within the middle three quarters for a responsive crop. "
        "This is qualitative concept art. Omit text, citations, axes, charts, numerical marks, "
        "measurement symbols, photographic evidence, added scientific conclusions, and logos. "
        "Leave short labels and paper-specific scientific marks to the separate deterministic graphic. "
        f"Subject: {subject}. Visual motif: {style}."
    )


def encode_cover(raw: bytes) -> str:
    if not raw or len(raw) > MAX_INPUT:
        raise ValueError("Image response exceeds its size limit.")
    with Image.open(BytesIO(raw), formats=("PNG", "JPEG", "WEBP")) as image:
        if min(image.size) < 128 or max(image.size) > 4096:
            raise ValueError("Image response has unsupported dimensions.")
        image = ImageOps.fit(image.convert("RGB"), (960, 540), method=Image.Resampling.LANCZOS)
        for quality in (82, 73, 63, 53):
            payload = BytesIO()
            image.save(payload, format="WEBP", quality=quality)
            data = payload.getvalue()
            if len(data) <= MAX_OUTPUT:
                return "data:image/webp;base64," + b64encode(data).decode("ascii")
    raise ValueError("Compressed cover exceeds its size limit.")


def generate_cover(client, model: str, subject: str, motif: str) -> str:
    result = client.interactions.create(
        model=model,
        input=illustration_prompt(subject, motif),
        response_format={"type": "image", "aspect_ratio": "16:9", "image_size": "1K", "mime_type": "image/jpeg"},
    )
    image = result.output_image
    if not image or not image.data or len(image.data) > MAX_INPUT * 4 // 3 + 4:
        raise ValueError("The illustration response has no usable image.")
    return encode_cover(b64decode(image.data, validate=True))
