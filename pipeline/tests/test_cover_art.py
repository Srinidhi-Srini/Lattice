from base64 import b64decode, b64encode
from io import BytesIO
from types import SimpleNamespace

import pytest
from PIL import Image

from pipeline.cover_art import MAX_OUTPUT, generate_cover
from pipeline.fixtures import drafts
from pipeline.storyboard import StoryboardError, assemble


def test_optional_cover_uses_a_bounded_editorial_image_without_rendered_labels():
    raw = BytesIO()
    Image.new("RGB", (720, 480), "#2a2342").save(raw, format="PNG")
    requests = []

    def create(**kwargs):
        requests.append(kwargs)
        return SimpleNamespace(output_image=SimpleNamespace(data=b64encode(raw.getvalue()).decode("ascii")))

    client = SimpleNamespace(interactions=SimpleNamespace(create=create))
    image = generate_cover(client, "test-image-model", "Lattice vibrations", "wave")
    assert requests[0]["model"] == "test-image-model"
    assert "label-free editorial" in requests[0]["input"]
    assert requests[0]["response_format"]["aspect_ratio"] == "16:9"
    data = b64decode(image.split(",", 1)[1])
    assert data.startswith(b"RIFF") and len(data) <= MAX_OUTPUT
    with Image.open(BytesIO(data)) as parsed:
        assert parsed.format == "WEBP" and parsed.size == (960, 540)


def test_storyboard_places_art_on_cover_and_branches_into_supported_relationships():
    _, inventory, draft = next(drafts())
    draft["slides"][-1].update({
        "template": "branch", "direction": "in",
        "center": {"title": "Reported scope", "glyph": "measure"},
        "items": [{"title": "Fixed chamber", "glyph": "layers"}, {"title": "Outdoor untested", "glyph": "orbit"}],
    })
    summary = assemble(inventory, draft)
    assert summary["formatVersion"] == 2 and summary["slides"][0]["art"]["motif"] == "measure"
    assert all("art" not in slide for slide in summary["slides"][1:])
    assert summary["slides"][-1]["visual"]["direction"] == "in"
    draft["slides"][-1]["items"][0]["title"] = "This label has too many words"
    with pytest.raises(StoryboardError, match="short diagram labels"):
        assemble(inventory, draft)
