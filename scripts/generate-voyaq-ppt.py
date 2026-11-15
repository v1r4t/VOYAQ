from __future__ import annotations

import subprocess
from pathlib import Path

from PIL import Image, ImageOps
from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.shapes import MSO_CONNECTOR, MSO_SHAPE
from pptx.enum.text import MSO_ANCHOR, PP_ALIGN
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / "public" / "presentation" / "assets"
BUILD = ROOT / ".ppt-build"
OUT = ROOT / "public" / "presentation" / "VOYAQ-Agency-Partnership-2026.pptx"

INK = RGBColor(0x2D, 0x2A, 0x24)
CREAM = RGBColor(0xF5, 0xF0, 0xEB)
WHITE = RGBColor(0xFF, 0xFF, 0xFF)
SURFACE_ALT = RGBColor(0xED, 0xE6, 0xDF)
ACCENT = RGBColor(0xA8, 0x51, 0x2E)
ACCENT_DARK = RGBColor(0x8A, 0x44, 0x26)
PEACH = RGBColor(0xF0, 0xD5, 0xC9)
PEACH_LIGHT = RGBColor(0xF5, 0xE3, 0xDB)
CLAY = RGBColor(0xC4, 0xA9, 0x9A)
MUTED = RGBColor(0x6B, 0x5E, 0x53)
SUCCESS = RGBColor(0x4A, 0x7C, 0x59)
WARNING = RGBColor(0xC4, 0x9B, 0x3C)
ERROR = RGBColor(0xB8, 0x4A, 0x4A)
DARK_MUTED = RGBColor(0xB9, 0xAF, 0xA3)

DISPLAY = "Arial Black"
BODY = "Arial"
MONO = "Courier New"

W, H = 13.333, 7.5
M = 0.65


def prepare_images() -> None:
    BUILD.mkdir(exist_ok=True)
    crops = [
        ("hero.webp", "cover.png", (1800, 1125), (0.5, 0.35)),
        ("workspace.webp", "workspace.png", (1600, 900), (0.5, 0.0)),
        ("hub-overview.webp", "hub.png", (1600, 900), (0.5, 0.0)),
        ("itinerary.webp", "itinerary.png", (1600, 900), (0.5, 0.0)),
        ("expenses.webp", "expenses.png", (1600, 900), (0.5, 0.0)),
        ("hub-map.webp", "map.png", (1600, 900), (0.5, 0.0)),
        ("mobile-hub.webp", "mobile.png", (900, 1600), (0.5, 0.0)),
    ]
    for src, dst, size, centering in crops:
        image = Image.open(ASSETS / src).convert("RGB")
        ImageOps.fit(
            image, size, method=Image.LANCZOS, centering=centering
        ).save(BUILD / dst, "PNG")

    qr_svg = (ASSETS / "demo-qr.svg").as_posix()
    qr_png = (BUILD / "qr.png").as_posix()
    subprocess.run(
        [
            "node",
            "-e",
            f"require('sharp')({qr_svg!r}).resize(600,600).png().toFile({qr_png!r})",
        ],
        check=True,
        cwd=ROOT,
    )


def add_text(
    slide,
    x,
    y,
    w,
    h,
    text,
    size=12,
    font=BODY,
    color=INK,
    bold=False,
    italic=False,
    align=PP_ALIGN.LEFT,
    anchor=MSO_ANCHOR.TOP,
    line_spacing=None,
    space_after=0,
    uppercase=False,
):
    box = slide.shapes.add_textbox(Inches(x), Inches(y), Inches(w), Inches(h))
    frame = box.text_frame
    frame.clear()
    frame.word_wrap = True
    frame.margin_left = 0
    frame.margin_right = 0
    frame.margin_top = 0
    frame.margin_bottom = 0
    frame.vertical_anchor = anchor
    for index, line in enumerate(str(text).split("\n")):
        paragraph = frame.paragraphs[0] if index == 0 else frame.add_paragraph()
        paragraph.alignment = align
        if line_spacing is not None:
            paragraph.line_spacing = line_spacing
        if space_after:
            paragraph.space_after = Pt(space_after)
        run = paragraph.add_run()
        run.text = line.upper() if uppercase else line
        run.font.name = font
        run.font.size = Pt(size)
        run.font.bold = bold
        run.font.italic = italic
        run.font.color.rgb = color
    return box


def add_link(
    slide,
    x,
    y,
    w,
    h,
    text,
    url,
    size=10,
    font=MONO,
    color=CREAM,
    bold=False,
):
    box = add_text(slide, x, y, w, h, text, size, font, color, bold=bold)
    box.click_action.hyperlink.address = url
    for paragraph in box.text_frame.paragraphs:
        for run in paragraph.runs:
            run.font.underline = True
    return box


def add_rect(
    slide,
    x,
    y,
    w,
    h,
    fill=None,
    line=INK,
    line_w=1.0,
    radius=0.04,
    shape=MSO_SHAPE.ROUNDED_RECTANGLE,
):
    rect = slide.shapes.add_shape(
        shape, Inches(x), Inches(y), Inches(w), Inches(h)
    )
    if fill is None:
        rect.fill.background()
    else:
        rect.fill.solid()
        rect.fill.fore_color.rgb = fill
    if line is None:
        rect.line.fill.background()
    else:
        rect.line.color.rgb = line
        rect.line.width = Pt(line_w)
    if shape == MSO_SHAPE.ROUNDED_RECTANGLE:
        rect.adjustments[0] = radius
    rect.shadow.inherit = False
    rect.text_frame.clear()
    return rect


def add_line(slide, x1, y1, x2, y2, color=INK, width=0.75):
    line = slide.shapes.add_connector(
        MSO_CONNECTOR.STRAIGHT,
        Inches(x1),
        Inches(y1),
        Inches(x2),
        Inches(y2),
    )
    line.line.color.rgb = color
    line.line.width = Pt(width)
    line.shadow.inherit = False
    return line


def add_picture(slide, name, x, y, w, h, alt=""):
    picture = slide.shapes.add_picture(
        str(BUILD / name), Inches(x), Inches(y), Inches(w), Inches(h)
    )
    picture._element.nvPicPr.cNvPr.set("descr", alt or name)
    return picture


def add_header(slide, number, section, dark=False):
    fg = CREAM if dark else INK
    muted = DARK_MUTED if dark else MUTED
    rule = RGBColor(0x5C, 0x55, 0x4A) if dark else RGBColor(0xC9, 0xC2, 0xB9)
    add_rect(
        slide,
        M,
        0.37,
        0.26,
        0.26,
        fill=ACCENT if not dark else CREAM,
        line=None,
        radius=0.03,
    )
    add_text(
        slide,
        M,
        0.385,
        0.26,
        0.2,
        "V",
        9,
        DISPLAY,
        CREAM if not dark else INK,
        bold=True,
        align=PP_ALIGN.CENTER,
    )
    add_text(slide, M + 0.38, 0.39, 1.1, 0.2, "VOYAQ", 9.5, DISPLAY, fg, bold=True)
    add_text(
        slide,
        M + 1.38,
        0.405,
        4.0,
        0.2,
        f"{number:02d} / {section.upper()}",
        8,
        MONO,
        ACCENT if not dark else PEACH,
        bold=True,
    )
    add_text(
        slide,
        8.5,
        0.405,
        4.18,
        0.2,
        "AGENCY PARTNERSHIP · 2026",
        8,
        MONO,
        muted,
        align=PP_ALIGN.RIGHT,
    )
    add_line(slide, M, 0.8, W - M, 0.8, rule, 0.6)
    add_line(slide, M, 6.98, W - M, 6.98, rule, 0.6)
    add_text(
        slide,
        M,
        7.08,
        5.0,
        0.18,
        "VOYAQ · CONFIDENTIAL",
        7.5,
        MONO,
        muted,
    )
    add_text(
        slide,
        W - M - 1.0,
        7.08,
        1.0,
        0.18,
        f"{number:02d} / 16",
        7.5,
        MONO,
        muted,
        align=PP_ALIGN.RIGHT,
    )


def add_title(slide, text, size=30, color=INK, width=12.0, height=1.1):
    add_text(
        slide,
        M,
        0.96,
        width,
        height,
        text,
        size,
        DISPLAY,
        color,
        bold=True,
        line_spacing=0.92,
        uppercase=True,
    )


def add_note(slide, text):
    slide.notes_slide.notes_text_frame.text = text


def add_chip(slide, x, y, w, text, dark=False):
    add_rect(
        slide,
        x,
        y,
        w,
        0.28,
        fill=None,
        line=PEACH if dark else INK,
        line_w=0.9,
    )
    add_text(
        slide,
        x,
        y + 0.065,
        w,
        0.16,
        text,
        7.5,
        MONO,
        PEACH if dark else INK,
        bold=True,
        align=PP_ALIGN.CENTER,
    )


def add_browser(slide, image, x, y, w, url="voyaq.vercel.app", dark=False):
    image_h = w * 9 / 16
    total_h = image_h + 0.3
    if dark:
        add_rect(slide, x + 0.1, y + 0.1, w, total_h, fill=PEACH, line=None, radius=0.05)
    add_rect(slide, x, y, w, total_h, fill=WHITE, line=INK, line_w=1.1, radius=0.05)
    add_rect(
        slide,
        x + 0.02,
        y + 0.02,
        w - 0.04,
        0.26,
        fill=SURFACE_ALT,
        line=None,
        radius=0.02,
    )
    for i, color in enumerate([ACCENT, WARNING, SUCCESS]):
        add_rect(
            slide,
            x + 0.12 + i * 0.13,
            y + 0.105,
            0.07,
            0.07,
            fill=color,
            line=None,
            radius=0.5,
            shape=MSO_SHAPE.OVAL,
        )
    add_text(
        slide,
        x + 0.58,
        y + 0.095,
        w - 0.7,
        0.15,
        url,
        6.8,
        MONO,
        MUTED,
    )
    add_picture(
        slide,
        image,
        x + 0.02,
        y + 0.3,
        w - 0.04,
        image_h - 0.02,
        alt="VOYAQ product screenshot",
    )
    return total_h


def add_card(slide, x, y, w, h, fill=WHITE, line=INK, dark=False):
    return add_rect(
        slide,
        x,
        y,
        w,
        h,
        fill=fill,
        line=line if not dark else CREAM,
        line_w=1.0,
        radius=0.05,
    )


def slide_bg(slide, color):
    fill = slide.background.fill
    fill.solid()
    fill.fore_color.rgb = color


def make_deck() -> Presentation:
    prs = Presentation()
    prs.slide_width = Inches(W)
    prs.slide_height = Inches(H)
    prs.core_properties.title = "VOYAQ — Agency Partnership 2026"
    prs.core_properties.author = "VOYAQ"
    prs.core_properties.subject = "Group travel consensus and pre-trip intelligence"
    prs.core_properties.comments = "Agency partnership, strategic investment, and acquisition option."

    # 01 — Cover
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, INK)
    add_rect(slide, 0, 0, 0.16, H, fill=ACCENT, line=None, radius=0)
    add_rect(
        slide,
        0.65,
        0.48,
        0.4,
        0.4,
        fill=CREAM,
        line=None,
        radius=0.03,
    )
    add_text(
        slide,
        0.65,
        0.505,
        0.4,
        0.3,
        "V",
        14,
        DISPLAY,
        INK,
        bold=True,
        align=PP_ALIGN.CENTER,
    )
    add_text(slide, 1.18, 0.52, 1.5, 0.28, "VOYAQ", 15, DISPLAY, CREAM, bold=True)
    add_text(
        slide,
        0.65,
        1.08,
        6.2,
        0.25,
        "AGENCY PARTNERSHIP · 2026",
        9,
        MONO,
        PEACH,
        bold=True,
    )
    add_text(
        slide,
        0.65,
        1.5,
        6.15,
        3.15,
        "GROUP TRAVEL,\nFINALLY\nBOOKABLE.",
        48,
        DISPLAY,
        CREAM,
        bold=True,
        line_spacing=0.9,
        uppercase=True,
    )
    add_text(
        slide,
        0.67,
        4.72,
        5.75,
        1.0,
        "VOYAQ turns scattered group intent into confirmed, budget-aligned, date-locked trips — with pre-trip intelligence that makes every traveller ready to go.",
        13.5,
        BODY,
        RGBColor(0xD8, 0xD1, 0xC7),
        line_spacing=1.18,
    )
    add_chip(slide, 0.65, 5.95, 1.35, "LIVE PRODUCT", dark=True)
    add_chip(slide, 2.1, 5.95, 1.3, "INDIA-FIRST", dark=True)
    add_chip(slide, 3.5, 5.95, 1.55, "AGENCY-READY", dark=True)
    add_text(
        slide,
        0.65,
        6.95,
        5.6,
        0.18,
        "CONFIDENTIAL — PREPARED FOR AGENCY PARTNERS",
        7.5,
        MONO,
        DARK_MUTED,
    )
    add_browser(slide, "cover.png", 7.2, 1.18, 5.35, dark=True)
    add_rect(
        slide,
        7.2,
        5.1,
        5.35,
        0.68,
        fill=ACCENT,
        line=None,
        radius=0.03,
    )
    add_text(
        slide,
        7.42,
        5.25,
        5.0,
        0.3,
        "GOA WEEKEND  ·  8 TRAVELLERS  ·  3 DECISIONS LOCKED",
        8,
        MONO,
        CREAM,
        bold=True,
    )
    add_text(
        slide,
        7.2,
        6.1,
        5.35,
        0.5,
        "One squad. One plan. One agency-ready handoff.",
        11,
        BODY,
        PEACH,
        italic=True,
    )
    add_note(
        slide,
        "Open with the shift: this is not a consumer trip planner. VOYAQ is the decision layer that turns group intent into an agency-ready booking. The live product is India-first today; the partnership model is global.",
    )

    # 02 — The gap
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 2, "The gap")
    add_title(slide, "GROUP TRAVEL STILL RUNS ON SCREENSHOTS AND “MAYBE.”", 30)
    add_text(
        slide,
        M,
        2.15,
        5.25,
        0.8,
        "The demand exists. The decision layer does not. Groups arrive at an agency exhausted, with half a plan and no confidence.",
        11,
        BODY,
        MUTED,
        line_spacing=1.2,
    )
    gap_items = [
        (
            "01",
            "Demand is fragmented",
            "Intent lives across chats, screenshots, DMs, and spreadsheets.",
        ),
        (
            "02",
            "Decisions never converge",
            "Destination, budget, and dates are negotiated in parallel.",
        ),
        (
            "03",
            "Confidence arrives too late",
            "Travellers discover costs, weather, and logistics after committing.",
        ),
    ]
    y = 3.2
    for number, heading, body in gap_items:
        add_text(slide, M, y, 0.4, 0.2, number, 9, MONO, ACCENT, bold=True)
        add_text(slide, M + 0.48, y - 0.02, 4.5, 0.3, heading, 12.5, DISPLAY, INK, bold=True)
        add_text(slide, M + 0.48, y + 0.3, 4.5, 0.5, body, 10, BODY, MUTED, line_spacing=1.15)
        add_line(slide, M, y + 0.92, M + 5.0, y + 0.92, RGBColor(0xC9, 0xC2, 0xB9), 0.6)
        y += 1.12

    add_card(slide, 6.55, 1.92, 6.12, 4.1)
    add_text(slide, 6.82, 2.13, 3.0, 0.25, "WEEKEND TRIP", 12, DISPLAY, INK, bold=True)
    add_text(slide, 10.8, 2.16, 1.55, 0.2, "8 PARTICIPANTS", 7, MONO, MUTED, align=PP_ALIGN.RIGHT)
    add_line(slide, 6.82, 2.5, 12.35, 2.5, RGBColor(0xC9, 0xC2, 0xB9), 0.6)
    bubbles = [
        ("RAHUL", "Goa?", 6.82, 2.68, 2.8, SURFACE_ALT),
        ("ANANYA", "Too expensive.", 9.5, 3.16, 2.55, PEACH_LIGHT),
        ("VIVEK", "What about Gokarna?", 6.82, 3.64, 3.25, SURFACE_ALT),
        ("SIDDHARTH", "I’m only free after the 15th.", 9.15, 4.12, 3.05, PEACH_LIGHT),
    ]
    for name, text, bx, by, bw, fill in bubbles:
        add_rect(slide, bx, by, bw, 0.38, fill=fill, line=RGBColor(0xD8, 0xD1, 0xC7), line_w=0.5, radius=0.15)
        add_text(slide, bx + 0.12, by + 0.06, 0.7, 0.12, name, 6.5, MONO, ACCENT_DARK, bold=True)
        add_text(slide, bx + 0.12, by + 0.17, bw - 0.24, 0.16, text, 8.5, BODY, INK)
    add_rect(slide, 8.1, 5.38, 2.1, 0.3, fill=ERROR, line=None, radius=0.15)
    add_text(slide, 8.1, 5.45, 2.1, 0.15, "127 UNREAD MESSAGES", 6.8, MONO, CREAM, bold=True, align=PP_ALIGN.CENTER)
    add_text(
        slide,
        M,
        6.35,
        11.9,
        0.3,
        "THE DEMAND EXISTS. THE DECISION LAYER DOES NOT.",
        14,
        DISPLAY,
        INK,
        bold=True,
    )
    add_note(
        slide,
        "Agencies do not need another lead source. They need qualified groups. Today, the group arrives after the decision has already leaked away. The three failures are demand fragmentation, decision deadlock, and late confidence.",
    )

    # 03 — Why now
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 3, "Why now")
    add_title(slide, "THE GROUP TRAVEL LAYER IS FINALLY BUILDABLE.", 30)
    add_text(
        slide,
        M,
        2.12,
        7.7,
        0.65,
        "Three shifts make this the right moment to own the layer between group intent and a booking.",
        11,
        BODY,
        MUTED,
        line_spacing=1.15,
    )
    shifts = [
        ("01", "Group travel is under-digitised", "Youth and group travel remain large, fragmented, and largely planned outside booking systems."),
        ("02", "Agencies need qualified demand", "Rising acquisition costs make pre-aligned groups more valuable than raw inquiries."),
        ("03", "AI + destination data scale", "Weather, safety, costs, and transport can now be delivered in context."),
    ]
    x = M
    for number, heading, body in shifts:
        add_card(slide, x, 3.0, 3.85, 1.95)
        add_rect(slide, x, 3.0, 3.85, 0.06, fill=ACCENT, line=None, radius=0)
        add_text(slide, x + 0.2, 3.18, 0.4, 0.18, number, 8.5, MONO, ACCENT, bold=True)
        add_text(slide, x + 0.2, 3.44, 3.4, 0.55, heading, 12.2, DISPLAY, INK, bold=True, line_spacing=0.95)
        add_text(slide, x + 0.2, 3.98, 3.4, 0.7, body, 9.4, BODY, MUTED, line_spacing=1.16)
        x += 4.05
    add_rect(slide, M, 5.22, 12.0, 0.78, fill=PEACH_LIGHT, line=None, radius=0.03)
    add_text(
        slide,
        M + 0.24,
        5.43,
        11.5,
        0.3,
        "THE GAP ISN’T DEMAND. IT’S THE LAYER BETWEEN INTENT AND BOOKING.",
        16,
        DISPLAY,
        INK,
        bold=True,
    )
    add_text(
        slide,
        M,
        6.22,
        11.9,
        0.25,
        "MARKET SIZING WILL BE BUILT WITH THE PILOT PARTNER’S BOOKING DATA.",
        7.5,
        MONO,
        MUTED,
    )
    add_note(
        slide,
        "Do not overclaim the market. The three shifts are real and observable: group travel is under-digitised, agencies need better demand, and the tools to deliver pre-trip intelligence now exist. Market sizing will be built with the pilot partner’s booking data.",
    )

    # 04 — Insight (dark)
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, INK)
    add_header(slide, 4, "The insight", dark=True)
    add_title(slide, "GROUPS DON’T FAIL AT BOOKING. THEY FAIL BEFORE IT.", 32, CREAM)
    add_text(
        slide,
        M,
        2.12,
        11.9,
        0.5,
        "The booking is the last mile. The decision is the market. VOYAQ owns the two steps most products skip.",
        12,
        BODY,
        RGBColor(0xD8, 0xD1, 0xC7),
        line_spacing=1.2,
    )
    steps = [
        ("01", "INTENT", "“We should go somewhere.”"),
        ("02", "CONSENSUS", "Destination, budget, dates."),
        ("03", "CONFIDENCE", "Cost, safety, weather, logistics."),
        ("04", "BOOKING", "Agency fulfils a ready group."),
    ]
    x = M
    for index, (number, heading, body) in enumerate(steps):
        is_center = index in (1, 2)
        add_rect(
            slide,
            x,
            3.36,
            2.8,
            1.5,
            fill=ACCENT if is_center else None,
            line=CREAM,
            line_w=0.9,
            radius=0.04,
        )
        add_text(slide, x + 0.18, 3.52, 0.4, 0.15, number, 7.5, MONO, PEACH if is_center else PEACH, bold=True)
        add_text(slide, x + 0.18, 3.77, 2.4, 0.3, heading, 15, DISPLAY, CREAM, bold=True)
        add_text(slide, x + 0.18, 4.13, 2.4, 0.5, body, 8.8, BODY, CREAM if is_center else RGBColor(0xD8, 0xD1, 0xC7), line_spacing=1.1)
        if index < 3:
            add_text(slide, x + 2.86, 3.95, 0.28, 0.2, "→", 16, MONO, PEACH, bold=True)
        x += 3.1
    add_line(slide, M, 5.3, W - M, 5.3, RGBColor(0x5C, 0x55, 0x4A), 0.6)
    add_text(slide, M, 5.48, 6.0, 0.2, "VOYAQ OWNS CONSENSUS + CONFIDENCE", 7.5, MONO, PEACH, bold=True)
    add_text(slide, 7.5, 5.48, 5.18, 0.2, "THE AGENCY OWNS FULFILMENT", 7.5, MONO, DARK_MUTED, bold=True, align=PP_ALIGN.RIGHT)
    add_note(
        slide,
        "This is the thesis. The booking is the last mile. VOYAQ owns consensus and confidence; the agency owns fulfilment. That separation is why this can be a partnership rather than a competitor.",
    )

    # 05 — Product
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 5, "The product")
    add_title(slide, "ONE PLACE FOR THE DECISION, THE DESTINATION, AND THE TRIP.", 27)
    add_text(
        slide,
        M,
        1.92,
        11.9,
        0.45,
        "Three surfaces, one decision layer — built around how groups actually plan, not how booking forms expect them to.",
        10.5,
        BODY,
        MUTED,
    )
    pillars = [
        ("01 / SQUAD", "Squad workspace", "Vote on destinations, align budgets, lock dates, run polls, and stay in sync in realtime.", "workspace.png"),
        ("02 / DESTINATION", "Destination intelligence", "Weather, safety, food, places, maps, events, transport, costs, and AI tips before the trip.", "hub.png"),
        ("03 / TRIP", "Trip command center", "Itinerary, shared expenses, settlement, PDF export, and offline access in one place.", "itinerary.png"),
    ]
    x = M
    for label, heading, body, image in pillars:
        add_card(slide, x, 2.45, 3.85, 4.2)
        add_picture(slide, image, x + 0.02, 2.47, 3.81, 2.14, alt=heading)
        add_text(slide, x + 0.2, 4.78, 2.5, 0.16, label, 7.5, MONO, ACCENT, bold=True)
        add_text(slide, x + 0.2, 5.0, 3.35, 0.5, heading, 13.5, DISPLAY, INK, bold=True, line_spacing=0.9)
        add_text(slide, x + 0.2, 5.58, 3.35, 0.75, body, 9.2, BODY, MUTED, line_spacing=1.15)
        x += 4.05
    add_note(
        slide,
        "Three product pillars: the squad workspace, destination intelligence, and the trip command center. The important point for an agency is that all three feed the same handoff.",
    )

    # 06 — How it works
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 6, "How it works")
    add_title(slide, "FROM “WE SHOULD GO SOMEWHERE” TO A BOOKABLE BRIEF.", 28)
    add_text(
        slide,
        M,
        1.9,
        11.9,
        0.45,
        "The squad makes the decisions. VOYAQ turns those decisions into a structured handoff an agency can price and fulfil.",
        10.5,
        BODY,
        MUTED,
    )
    steps = [
        ("01", "Create or join", "One invite link. No spreadsheet, no chasing eight people."),
        ("02", "Decide together", "Destination, budget, dates, and polls — with a visible majority."),
        ("03", "Lock the trip", "Consensus becomes a fixed plan: destination, budget, and dates."),
        ("04", "Hand off", "Agency receives a qualified group and a bookable brief."),
    ]
    x = M
    for index, (number, heading, body) in enumerate(steps):
        add_card(slide, x, 2.5, 2.85, 2.1)
        add_rect(slide, x + 0.18, 2.68, 0.42, 0.42, fill=PEACH, line=None, radius=0.5, shape=MSO_SHAPE.OVAL)
        add_text(slide, x + 0.18, 2.79, 0.42, 0.18, number, 8, MONO, ACCENT_DARK, bold=True, align=PP_ALIGN.CENTER)
        add_text(slide, x + 0.18, 3.25, 2.45, 0.45, heading, 13, DISPLAY, INK, bold=True, line_spacing=0.9)
        add_text(slide, x + 0.18, 3.76, 2.45, 0.65, body, 9.2, BODY, MUTED, line_spacing=1.15)
        if index < 3:
            add_text(slide, x + 2.87, 3.3, 0.18, 0.2, "→", 14, MONO, ACCENT, bold=True)
        x += 3.05
    add_line(slide, M, 5.12, W - M, 5.12, RGBColor(0xC9, 0xC2, 0xB9), 0.6)
    labels = ["THE SQUAD DECIDES", "VOYAQ STRUCTURES", "THE AGENCY FULFILS"]
    xs = [M, 4.55, 8.45]
    for label, lx in zip(labels, xs):
        add_text(slide, lx, 5.35, 3.3, 0.2, label, 8, MONO, MUTED, bold=True)
    add_note(
        slide,
        "Walk the four steps. The key is step four: the agency receives a structured brief, not another inquiry. The squad decides; VOYAQ structures; the agency fulfils.",
    )

    # 07 — Pre-trip intelligence
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 7, "Pre-trip intelligence")
    add_title(
        slide,
        "EVERY TRAVELLER ARRIVES INFORMED — NOT ANXIOUS.",
        26,
        width=8.9,
        height=1.3,
    )
    add_text(
        slide,
        M,
        1.92,
        8.4,
        0.45,
        "Before anyone books, VOYAQ answers the questions that create cancellations and support tickets.",
        10.5,
        BODY,
        MUTED,
    )
    add_rect(slide, 9.85, 1.15, 2.8, 0.62, fill=PEACH_LIGHT, line=None, radius=0.04)
    add_text(slide, 10.02, 1.22, 0.55, 0.25, "15", 18, DISPLAY, ACCENT, bold=True)
    add_text(slide, 10.55, 1.24, 1.8, 0.2, "DESTINATION MODULES", 6.5, MONO, MUTED, bold=True)
    add_text(slide, 10.02, 1.5, 0.55, 0.2, "26", 14, DISPLAY, ACCENT, bold=True)
    add_text(slide, 10.55, 1.51, 1.9, 0.2, "INDIAN STATES OF LOCAL INTEL", 6.2, MONO, MUTED, bold=True)
    modules = [
        ("WX", "Weather"),
        ("SAFE", "Safety"),
        ("EAT", "Food"),
        ("SEE", "Places"),
        ("MAP", "Map"),
        ("EVT", "Events"),
        ("MOVE", "Transport"),
        ("₹", "Budget"),
        ("AI", "AI Tips"),
    ]
    mx, my = M, 2.62
    for index, (code, label) in enumerate(modules):
        col = index % 3
        row = index // 3
        x = mx + col * 1.58
        y = my + row * 0.96
        add_card(slide, x, y, 1.46, 0.82)
        add_text(slide, x + 0.12, y + 0.1, 0.8, 0.12, code, 6.5, MONO, ACCENT, bold=True)
        add_text(slide, x + 0.12, y + 0.35, 1.2, 0.25, label, 10, DISPLAY, INK, bold=True)
    add_browser(slide, "hub.png", 5.95, 2.15, 6.4, dark=False)
    add_text(slide, 5.95, 6.12, 6.4, 0.2, "ONE HUB. EVERY PRE-TRIP QUESTION.", 7, MONO, MUTED, bold=True)
    add_line(slide, M, 6.0, 5.55, 6.0, RGBColor(0xC9, 0xC2, 0xB9), 0.6)
    values = [
        ("FEWER CANCELLATIONS", "Expectations set before booking."),
        ("FEWER SUPPORT TICKETS", "Answers live in the product."),
        ("BETTER UPSELL", "Context creates relevant add-ons."),
    ]
    vx = M
    for heading, body in values:
        add_text(slide, vx, 6.32, 1.55, 0.18, heading, 7.5, MONO, INK, bold=True)
        add_text(slide, vx, 6.52, 1.55, 0.28, body, 7.2, BODY, MUTED, line_spacing=1.0)
        vx += 1.65
    add_note(
        slide,
        "This is the differentiator for the agency: fewer cancellations, fewer support tickets, and better attach rates because the traveller already understands the destination. The product exposes 15 destination modules across 26 Indian states.",
    )

    # 08 — Agency brief
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 8, "For agencies")
    add_title(slide, "A QUALIFIED GROUP, NOT ANOTHER INQUIRY.", 30)
    add_text(
        slide,
        M,
        1.92,
        11.9,
        0.45,
        "The agency receives a structured brief: who is going, what they have agreed, what they can spend, and how ready they are.",
        10.5,
        BODY,
        MUTED,
    )
    add_card(slide, M, 2.48, 5.65, 3.95)
    add_text(slide, M + 0.25, 2.7, 2.5, 0.2, "GROUP BRIEF / VOYAQ", 8, MONO, INK, bold=True)
    add_rect(slide, 4.55, 2.64, 1.2, 0.26, fill=PEACH, line=None, radius=0.5)
    add_text(slide, 4.55, 2.7, 1.2, 0.14, "ILLUSTRATIVE", 6, MONO, ACCENT_DARK, bold=True, align=PP_ALIGN.CENTER)
    add_line(slide, M + 0.25, 3.02, 6.2, 3.02, INK, 1.0)
    rows = [
        ("Destination", "Goa"),
        ("Dates", "15 – 18 Aug 2026"),
        ("Travellers", "8"),
        ("Budget", "₹15,000 pp"),
        ("Decisions", "3 / 3 locked"),
        ("Readiness", "Prepared"),
    ]
    y = 3.14
    for label, value in rows:
        add_text(slide, M + 0.25, y, 1.5, 0.18, label, 7, MONO, MUTED, bold=True)
        add_text(slide, 3.2, y - 0.01, 3.0, 0.22, value, 10.5, BODY, INK, bold=True, align=PP_ALIGN.RIGHT)
        add_line(slide, M + 0.25, y + 0.3, 6.2, y + 0.3, RGBColor(0xD8, 0xD1, 0xC7), 0.4)
        y += 0.43
    stamp = add_rect(slide, 5.0, 5.78, 1.15, 0.3, fill=None, line=SUCCESS, line_w=1.1, radius=0.03)
    stamp.rotation = -4
    add_text(slide, 5.0, 5.85, 1.15, 0.14, "AGENCY-READY", 6.5, MONO, SUCCESS, bold=True, align=PP_ALIGN.CENTER)
    values = [
        ("Lower CAC", "Reach groups that already agree on the trip."),
        ("Higher conversion", "Budget and dates are settled before the first call."),
        ("Less coordination", "No chasing eight people for the same answer."),
        ("Attach-rate upside", "Stay, transport, and experiences arrive in context."),
        ("Demand data", "See where groups want to go before they book."),
        ("White-label / API", "Plug the decision layer into your own funnel."),
    ]
    y = 2.5
    for heading, body in values:
        add_rect(slide, 6.85, y + 0.04, 0.22, 0.22, fill=SUCCESS, line=None, radius=0.5, shape=MSO_SHAPE.OVAL)
        add_text(slide, 6.85, y + 0.075, 0.22, 0.12, "✓", 7, BODY, CREAM, bold=True, align=PP_ALIGN.CENTER)
        add_text(slide, 7.2, y, 4.8, 0.2, heading, 10.5, DISPLAY, INK, bold=True)
        add_text(slide, 7.2, y + 0.24, 4.8, 0.2, body, 8.5, BODY, MUTED)
        add_line(slide, 6.85, y + 0.55, 12.4, y + 0.55, RGBColor(0xD8, 0xD1, 0xC7), 0.4)
        y += 0.62
    add_note(
        slide,
        "Show the Group Brief as the artifact the agency receives. The example is illustrative, not a real booking. The value is qualified demand: decisions are locked, budget is known, and the traveller is prepared.",
    )

    # 09 — Business model
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 9, "Business model")
    add_title(slide, "THREE WAYS THIS BECOMES REVENUE.", 30)
    add_text(
        slide,
        M,
        1.92,
        11.9,
        0.45,
        "The pilot decides which model fits the partner. Every path is built on the same asset: the decision layer.",
        10.5,
        BODY,
        MUTED,
    )
    revenue = [
        ("01 / REFERRAL", "Referral / commission", "A fee per confirmed group handed to the agency."),
        ("02 / PLATFORM", "White-label SaaS", "A branded planning layer for the agency’s own funnel."),
        ("03 / PER TRIP", "Per-trip platform fee", "A fee per trip, charged to the agency or the traveller."),
    ]
    x = M
    for label, heading, body in revenue:
        add_card(slide, x, 2.55, 3.85, 2.75)
        add_text(slide, x + 0.22, 2.75, 2.8, 0.16, label, 7.5, MONO, ACCENT, bold=True)
        add_text(slide, x + 0.22, 3.02, 3.3, 0.55, heading, 14, DISPLAY, INK, bold=True, line_spacing=0.92)
        add_text(slide, x + 0.22, 3.72, 3.3, 0.6, body, 9.5, BODY, MUTED, line_spacing=1.15)
        add_text(slide, x + 0.22, 4.88, 3.0, 0.16, "COMMERCIAL TERMS TO BE AGREED", 6.5, MONO, MUTED, bold=True)
        x += 4.05
    add_rect(slide, M, 5.72, 12.0, 0.62, fill=PEACH_LIGHT, line=None, radius=0.03)
    add_text(
        slide,
        M + 0.22,
        5.88,
        11.5,
        0.25,
        "DATA + INSIGHTS BECOME A FOURTH LAYER ONCE GROUP VOLUME IS ESTABLISHED.",
        9,
        MONO,
        INK,
        bold=True,
    )
    add_note(
        slide,
        "Keep this qualitative. The pilot determines whether the partner prefers referral, white-label, or per-trip economics. No invented percentages or amounts.",
    )

    # 10 — Moat (dark)
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, INK)
    add_header(slide, 10, "The moat", dark=True)
    add_title(slide, "OWN THE DECISION LAYER, NOT THE TRANSACTION.", 30, CREAM)
    add_text(
        slide,
        M,
        2.1,
        5.0,
        1.0,
        "Transactions are available to anyone with a supplier. The decision layer compounds: every squad makes the next handoff smarter.",
        11,
        BODY,
        RGBColor(0xD8, 0xD1, 0xC7),
        line_spacing=1.18,
    )
    add_rect(slide, 6.4, 2.05, 6.25, 1.3, fill=None, line=PEACH, line_w=1.0, radius=0.04)
    add_text(
        slide,
        6.65,
        2.25,
        5.7,
        0.8,
        "TRANSACTIONS ARE COMMODITISED.\nDECISIONS ARE NOT.",
        16,
        DISPLAY,
        CREAM,
        bold=True,
        line_spacing=1.0,
    )
    moats = [
        ("01 / SIGNAL", "Group-intent graph", "Destination, budget, date, and preference signals from real squads."),
        ("02 / CONTENT", "Destination intelligence", "Structured pre-trip content across states, categories, and seasons."),
        ("03 / DISTRIBUTION", "Agency relationships", "White-label and API handoffs that make VOYAQ the default layer."),
    ]
    x = M
    for label, heading, body in moats:
        add_rect(slide, x, 4.1, 3.85, 2.0, fill=None, line=CREAM, line_w=0.9, radius=0.04)
        add_text(slide, x + 0.2, 4.28, 2.9, 0.15, label, 7, MONO, PEACH, bold=True)
        add_text(slide, x + 0.2, 4.54, 3.35, 0.5, heading, 13, DISPLAY, CREAM, bold=True, line_spacing=0.9)
        add_text(slide, x + 0.2, 5.1, 3.35, 0.65, body, 9, BODY, RGBColor(0xD8, 0xD1, 0xC7), line_spacing=1.12)
        x += 4.05
    add_note(
        slide,
        "The moat is not the booking transaction. It is the decision layer: the group-intent graph, the destination intelligence, and the agency distribution relationships.",
    )

    # 11 — Expansion
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 11, "Wedge → expansion")
    add_title(slide, "INDIA STUDENT GROUPS ARE THE WEDGE. GLOBAL GROUP TRAVEL IS THE MARKET.", 26)
    add_text(
        slide,
        M,
        1.9,
        11.9,
        0.45,
        "The same decision layer travels: consensus, confidence, and an agency-ready handoff work in every group-travel market.",
        10.5,
        BODY,
        MUTED,
    )
    columns = [
        ("LIVE TODAY", "India-first student squads", ["Live deployed product", "15 destination modules", "26 states of local intel", "Realtime planning + expenses"], True),
        ("NEXT", "Agency pilots", ["One route / one season", "White-label workspace", "Booking handoff + API", "Destination coverage"], False),
        ("LATER", "Global group travel", ["Multi-country destinations", "Agency distribution at scale", "Demand + pricing data", "Strategic acquisition surface"], False),
    ]
    x = M
    for tag, heading, items, live in columns:
        add_rect(slide, x, 2.48, 3.85, 3.7, fill=ACCENT if live else WHITE, line=None if live else INK, line_w=1.0, radius=0.04)
        add_rect(slide, x + 0.2, 2.68, 1.1, 0.24, fill=None, line=CREAM if live else INK, line_w=0.8, radius=0.5)
        add_text(slide, x + 0.2, 2.73, 1.1, 0.14, tag, 6, MONO, CREAM if live else INK, bold=True, align=PP_ALIGN.CENTER)
        add_text(slide, x + 0.2, 3.05, 3.35, 0.55, heading, 14, DISPLAY, CREAM if live else INK, bold=True, line_spacing=0.9)
        y = 3.78
        for item in items:
            add_line(slide, x + 0.2, y - 0.08, x + 3.55, y - 0.08, RGBColor(0x5C, 0x55, 0x4A) if live else RGBColor(0xD8, 0xD1, 0xC7), 0.4)
            add_text(slide, x + 0.2, y, 3.3, 0.2, item, 8.8, BODY, CREAM if live else MUTED)
            y += 0.46
        x += 4.05
    add_line(slide, M, 6.38, W - M, 6.38, RGBColor(0xC9, 0xC2, 0xB9), 0.6)
    add_text(slide, M, 6.53, 5.0, 0.18, "SAME DECISION LAYER. BIGGER MAP.", 7.5, MONO, MUTED, bold=True)
    add_text(slide, 10.0, 6.53, 2.7, 0.18, "INDIA → GLOBAL", 7.5, MONO, MUTED, bold=True, align=PP_ALIGN.RIGHT)
    add_note(
        slide,
        "Be explicit: India-first student groups are live today. Global group travel is the expansion. The same decision layer, a bigger map.",
    )

    # 12 — Product depth
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 12, "Product depth")
    add_title(slide, "THE PRODUCT IS ALREADY BUILT.", 30)
    add_text(
        slide,
        M,
        1.92,
        11.9,
        0.45,
        "This is not a concept deck. The squad workflow, destination intelligence, and trip tools are live in the product today.",
        10.5,
        BODY,
        MUTED,
    )
    facts = [
        ("LIVE", "Deployed product", "Publicly accessible, production build."),
        ("SYNC", "Realtime squads", "Decisions update across members."),
        ("OFFLINE", "PWA + offline", "Trip details stay available on the move."),
        ("SPLIT", "Expense settlement", "Shared costs, balances, and settle-up."),
        ("AI", "AI trip tools", "Itinerary, tips, and budget allocation."),
        ("175", "Automated tests", "Type-safe, tested, and deployable."),
    ]
    for index, (code, heading, body) in enumerate(facts):
        col = index % 3
        row = index // 3
        x = M + col * 4.05
        y = 2.55 + row * 1.62
        add_card(slide, x, y, 3.85, 1.4)
        add_text(slide, x + 0.2, y + 0.16, 1.0, 0.14, code, 7, MONO, ACCENT, bold=True)
        add_text(slide, x + 0.2, y + 0.4, 3.3, 0.28, heading, 12.5, DISPLAY, INK, bold=True)
        add_text(slide, x + 0.2, y + 0.78, 3.3, 0.4, body, 8.8, BODY, MUTED)
    add_text(slide, M, 6.35, 11.9, 0.2, "CURRENT STAGE: LIVE PRODUCT, PRE-REVENUE, INDIA-FIRST.", 7.5, MONO, MUTED, bold=True)
    add_note(
        slide,
        "Only verifiable product facts. No user, revenue, or booking claims. Current stage is live product, pre-revenue, India-first.",
    )

    # 13 — Roadmap
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 13, "Roadmap")
    add_title(slide, "A 90-DAY PILOT, THEN A REPEATABLE AGENCY LAYER.", 28)
    add_text(
        slide,
        M,
        1.92,
        11.9,
        0.45,
        "Start where the value is easiest to prove: one partner, one route, one season. Then productise what works.",
        10.5,
        BODY,
        MUTED,
    )
    phases = [
        ("0 – 90 DAYS", "Prove the handoff", "One agency, one route or season.", ["Qualified groups delivered", "Conversion vs. baseline", "Support hours saved", "Attach rate on stay + transport"]),
        ("3 – 6 MONTHS", "Productise the layer", "Turn the pilot into a repeatable agency product.", ["White-label workspace", "Booking handoff + API", "More destinations", "Reporting for partners"]),
        ("6 – 12 MONTHS", "Scale the map", "Expand the same decision layer globally.", ["Multi-country coverage", "Multi-agency distribution", "Demand + pricing data", "Strategic acquisition surface"]),
    ]
    x = M
    for tag, heading, body, items in phases:
        add_card(slide, x, 2.5, 3.85, 3.55)
        add_rect(slide, x + 0.2, 2.7, 1.15, 0.24, fill=PEACH_LIGHT, line=None, radius=0.5)
        add_text(slide, x + 0.2, 2.75, 1.15, 0.14, tag, 6, MONO, ACCENT_DARK, bold=True, align=PP_ALIGN.CENTER)
        add_text(slide, x + 0.2, 3.08, 3.35, 0.5, heading, 15, DISPLAY, INK, bold=True, line_spacing=0.9)
        add_text(slide, x + 0.2, 3.62, 3.35, 0.35, body, 8.8, BODY, MUTED)
        y = 4.05
        for item in items:
            add_line(slide, x + 0.2, y - 0.06, x + 3.55, y - 0.06, RGBColor(0xD8, 0xD1, 0xC7), 0.4)
            add_text(slide, x + 0.2, y, 3.3, 0.2, item, 8.2, BODY, MUTED)
            y += 0.42
        x += 4.05
    add_line(slide, M, 6.22, W - M, 6.22, RGBColor(0xC9, 0xC2, 0xB9), 0.6)
    add_text(slide, M, 6.38, 6.5, 0.18, "SUCCESS IS MEASURED WITH THE PILOT PARTNER.", 7.5, MONO, MUTED, bold=True)
    add_text(slide, 9.4, 6.38, 3.3, 0.18, "THEN WE SCALE WHAT WORKS.", 7.5, MONO, MUTED, bold=True, align=PP_ALIGN.RIGHT)
    add_note(
        slide,
        "The roadmap starts with a measurable 90-day pilot. Then white-label and API; then global expansion. The metrics are agreed with the partner, not invented in the deck.",
    )

    # 14 — Founder
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, CREAM)
    add_header(slide, 14, "Team")
    add_title(slide, "BUILT BY SOMEONE WHO HAS SHIPPED THE HARD PARTS.", 28)
    add_text(
        slide,
        M,
        1.9,
        11.9,
        0.45,
        "A single founder with the product, engineering, and partnerships context to move from pilot to platform.",
        10.5,
        BODY,
        MUTED,
    )
    add_card(slide, M, 2.52, 5.9, 2.65)
    add_rect(slide, M + 0.24, 2.76, 1.1, 0.9, fill=PEACH, line=INK, line_w=1.0, radius=0.04)
    add_text(slide, M + 0.24, 2.98, 1.1, 0.35, "DV", 22, DISPLAY, INK, bold=True, align=PP_ALIGN.CENTER)
    add_text(slide, M + 1.6, 2.78, 1.0, 0.18, "FOUNDER", 7.5, MONO, ACCENT, bold=True)
    add_text(slide, M + 1.6, 3.04, 3.8, 0.4, "DHRUVA V", 24, DISPLAY, INK, bold=True)
    add_text(slide, M + 1.6, 3.52, 3.9, 0.45, "Building VOYAQ end-to-end — product, engineering, and partnerships.", 9.5, BODY, MUTED, line_spacing=1.1)
    add_link(slide, M + 1.6, 4.2, 1.5, 0.18, "EMAIL", "mailto:dhruvav0308@gmail.com", size=7, color=INK, bold=True)
    add_link(slide, M + 2.7, 4.2, 1.8, 0.18, "LINKEDIN", "https://www.linkedin.com/in/dhruva-vura/", size=7, color=INK, bold=True)
    why = [
        ("01", "Shipped the live product end-to-end, not a concept deck."),
        ("02", "Owns the product, engineering, and partnership motion."),
        ("03", "Close enough to the student segment to build the right wedge."),
    ]
    y = 2.6
    for number, text in why:
        add_text(slide, 6.9, y, 0.4, 0.18, number, 8, MONO, ACCENT, bold=True)
        add_text(slide, 7.4, y - 0.02, 5.2, 0.4, text, 10.5, BODY, INK, line_spacing=1.1)
        add_line(slide, 6.9, y + 0.55, 12.4, y + 0.55, RGBColor(0xD8, 0xD1, 0xC7), 0.5)
        y += 0.7
    add_rect(slide, M, 5.62, 11.95, 0.65, fill=PEACH_LIGHT, line=None, radius=0.03)
    add_text(slide, M + 0.22, 5.8, 11.5, 0.25, "A SINGLE FOUNDER. A FULL-STACK PRODUCT. A CLEAR PILOT PATH.", 11, DISPLAY, INK, bold=True)
    add_note(
        slide,
        "One founder, one product, one clear pilot path. The point is execution credibility, not a large team slide.",
    )

    # 15 — The ask (dark)
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, INK)
    add_header(slide, 15, "The ask", dark=True)
    add_title(slide, "START WITH A PILOT. SCALE WITH INVESTMENT. EXIT WITH ACQUISITION.", 26, CREAM)
    add_text(
        slide,
        M,
        2.05,
        11.9,
        0.45,
        "The pilot is the first conversation. The investment and acquisition tracks exist because the same partner can compound the same asset.",
        10.5,
        BODY,
        RGBColor(0xD8, 0xD1, 0xC7),
    )
    asks = [
        ("01 / PILOT", "Pilot partnership", "One route or season, 90 days, with success metrics agreed upfront.", ["Goa weekend example (illustrative)", "Qualified groups + conversion", "Support hours saved"], "NEXT: SCOPING CALL", True),
        ("02 / INVEST", "Strategic investment", "Fund the agency layer once the pilot proves the handoff.", ["Agency integrations", "Destination coverage", "Growth + compliance"], "AMOUNT TO BE DISCUSSED", False),
        ("03 / ACQUIRE", "Acquisition option", "For the partner who wants to own the decision layer outright.", ["Earn-out or right of first refusal", "Tied to pilot performance", "Team + product continuity"], "TERMS TO BE DISCUSSED", False),
    ]
    x = M
    for label, heading, body, items, footer, primary in asks:
        add_rect(slide, x, 2.65, 3.85, 3.55, fill=ACCENT if primary else None, line=CREAM if not primary else None, line_w=0.9, radius=0.04)
        add_text(slide, x + 0.2, 2.84, 2.8, 0.16, label, 7, MONO, CREAM if primary else PEACH, bold=True)
        add_text(slide, x + 0.2, 3.1, 3.35, 0.45, heading, 14.5, DISPLAY, CREAM, bold=True, line_spacing=0.9)
        add_text(slide, x + 0.2, 3.65, 3.35, 0.5, body, 8.8, BODY, CREAM if primary else RGBColor(0xD8, 0xD1, 0xC7), line_spacing=1.1)
        y = 4.25
        for item in items:
            add_line(slide, x + 0.2, y - 0.05, x + 3.55, y - 0.05, RGBColor(0x8A, 0x6E, 0x5C) if primary else RGBColor(0x5C, 0x55, 0x4A), 0.4)
            add_text(slide, x + 0.2, y, 3.35, 0.18, item, 7.8, BODY, CREAM if primary else RGBColor(0xD8, 0xD1, 0xC7))
            y += 0.36
        add_text(slide, x + 0.2, 5.82, 3.2, 0.16, footer, 6.2, MONO, CREAM if primary else DARK_MUTED, bold=True)
        x += 4.05
    add_text(slide, M, 6.45, 11.9, 0.2, "WE ARE LOOKING FOR ONE AGENCY PARTNER TO PROVE THE MODEL WITH US.", 8, MONO, PEACH, bold=True)
    add_note(
        slide,
        "The ask is a ladder: pilot first, strategic investment second, acquisition option last. No invented terms. The Goa example is explicitly illustrative.",
    )

    # 16 — Close
    slide = prs.slides.add_slide(prs.slide_layouts[6])
    slide_bg(slide, INK)
    add_rect(slide, 0, 0, 0.16, H, fill=ACCENT, line=None, radius=0)
    add_text(slide, M, 1.18, 5.0, 0.2, "CLOSE", 8, MONO, PEACH, bold=True)
    add_text(
        slide,
        M,
        1.55,
        7.4,
        2.4,
        "LET’S MAKE\nGROUP TRAVEL\nBOOKABLE.",
        40,
        DISPLAY,
        CREAM,
        bold=True,
        line_spacing=0.9,
    )
    add_text(
        slide,
        M,
        4.1,
        6.2,
        0.9,
        "Bring one route or season. We’ll bring the decision layer, the destination intelligence, and a pilot plan we can measure.",
        12,
        BODY,
        RGBColor(0xD8, 0xD1, 0xC7),
        line_spacing=1.18,
    )
    add_line(slide, M, 5.2, 7.6, 5.2, RGBColor(0x5C, 0x55, 0x4A), 0.6)
    add_text(slide, M, 5.38, 1.0, 0.15, "FOUNDER", 7, MONO, PEACH, bold=True)
    add_text(slide, M, 5.6, 3.0, 0.3, "DHRUVA V", 20, DISPLAY, CREAM, bold=True)
    add_link(slide, M, 6.02, 4.0, 0.2, "dhruvav0308@gmail.com", "mailto:dhruvav0308@gmail.com", size=9.5, color=CREAM)
    add_link(slide, M, 6.28, 4.0, 0.2, "linkedin.com/in/dhruva-vura", "https://www.linkedin.com/in/dhruva-vura/", size=9.5, color=CREAM)
    add_link(slide, M, 6.54, 4.0, 0.2, "voyaq.vercel.app", "https://voyaq.vercel.app", size=9.5, color=CREAM)
    add_text(slide, 8.9, 1.65, 3.45, 3.45, "", 10)
    add_rect(slide, 8.75, 1.55, 3.55, 3.6, fill=WHITE, line=CREAM, line_w=1.0, radius=0.04)
    add_picture(slide, "qr.png", 9.0, 1.8, 3.05, 3.05, alt="QR code to the VOYAQ live product")
    add_text(slide, 8.75, 5.35, 3.55, 0.2, "SCAN TO OPEN THE LIVE PRODUCT", 6.5, MONO, PEACH, bold=True, align=PP_ALIGN.CENTER)
    add_text(slide, 8.75, 5.7, 3.55, 0.2, "PILOT · INVEST · ACQUIRE", 6.5, MONO, DARK_MUTED, bold=True, align=PP_ALIGN.CENTER)
    add_line(slide, M, 6.98, W - M, 6.98, RGBColor(0x5C, 0x55, 0x4A), 0.6)
    add_text(slide, M, 7.08, 6.0, 0.18, "VOYAQ · GROUP TRAVEL, FINALLY BOOKABLE.", 7.5, MONO, DARK_MUTED, bold=True)
    add_text(slide, W - M - 1.0, 7.08, 1.0, 0.18, "16 / 16", 7.5, MONO, DARK_MUTED, bold=True, align=PP_ALIGN.RIGHT)
    add_note(
        slide,
        "Close with the live product and the contact details. Invite the pilot conversation. The QR code opens voyaq.vercel.app.",
    )

    return prs


def main() -> None:
    prepare_images()
    prs = make_deck()
    prs.save(OUT)
    print(f"wrote {OUT.relative_to(ROOT)}")
    print(f"slides: {len(prs.slides)}")


if __name__ == "__main__":
    main()
