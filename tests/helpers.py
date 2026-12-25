"""Steps shared by the tests."""
import pathlib

SITE = pathlib.Path(__file__).parent.parent / "site"

PHONE, SMALL, DESKTOP = (390, 844), (360, 640), (1366, 850)
LETTER = (
    "Migs,\n\nAlam kong pagod ka pag-uwi mo galing duty, kaya hindi ko na ito hahabaan. "
    "Gusto ko lang may mabasa ka paggising mo na galing sa akin.\n\nAng bilis, 'no? Parang kailan lang."
)
CARD = {"from": "Bea", "to": "Migs", "date": "2025-10-23", "hint": "Unang date natin?", "cityA": "lipa", "cityB": "dxb", "letter": LETTER}


def fill(page, **values):
    for name, value in {**CARD, **values}.items():
        if name.startswith("city"):
            page.select_option(f"#{name}", value)
        else:
            page.fill(f"#{name}", value)


def make_link(page, url, **values):
    page.goto(url)
    fill(page, **values)
    page.click("#makeBtn")
    page.wait_for_selector("#result:not([hidden])")
    return page.input_value("#linkOut")


def wait_state(page, state, timeout=15000):
    page.wait_for_selector(f'body[data-state="{state}"]', timeout=timeout)


def to_code(page, link):
    page.goto(link)
    wait_state(page, "env")
    page.click("#envBtn")
    wait_state(page, "code")


def type_code(page, digits):
    for digit in digits:
        page.click(f'#keypad [data-k="{digit}"]')


def open_card(page, link, digits="10232025"):
    to_code(page, link)
    type_code(page, digits)
    wait_state(page, "card")


def scroll_through(page):
    """Scroll like a thumb would, down to the end."""
    page.wait_for_timeout(600)
    step = page.viewport_size["height"] * 0.6
    while page.evaluate("s => { const y = scrollY; scrollBy({ top: s, behavior: 'instant' }); return scrollY > y; }", step):
        page.wait_for_timeout(60)
    page.wait_for_timeout(1000)
