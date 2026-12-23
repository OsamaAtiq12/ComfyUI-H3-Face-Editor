"""H3 Face Editor: act out a face with the mouse, give it a voice, and hand both to MiniMax H3."""
import utils.session
import os

from .nodes import NODE_CLASS_MAPPINGS, NODE_DISPLAY_NAME_MAPPINGS

WEB_DIRECTORY = "./web"
__all__ = ["NODE_CLASS_MAPPINGS", "NODE_DISPLAY_NAME_MAPPINGS", "WEB_DIRECTORY"]

try:  # the editor is a complete web page of its own, so it gets its own address instead of being loaded into ComfyUI's page
    from aiohttp import web
    from server import PromptServer

    HERE = os.path.dirname(os.path.abspath(__file__))
    PromptServer.instance.app.add_routes([
        web.static("/h3face/editor", os.path.join(HERE, "editor")),
        web.static("/h3face/examples", os.path.join(HERE, "examples")),
    ])
except Exception as e:  # e.g. the nodes are imported without a running server
    print(f"[H3 Face Editor] the editor page is not available: {e}")
