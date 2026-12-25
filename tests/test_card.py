"""Run everything: python -m pytest tests"""
import random
import re

import pytest
from playwright.sync_api import expect, sync_playwright

import serve
from helpers import (
    DESKTOP, LETTER, PHONE, SITE, SMALL, fill, make_link, open_card, scroll_through, to_code, type_code, wait_state,
)

SIZES = [PHONE, SMALL, DESKTOP]


@pytest.fixture(scope="session")
def browser():
    with sync_playwright() as p:
        chrome = p.chromium.launch(channel="chrome")
        yield chrome
        chrome.close()


@pytest.fixture(scope="session")
def plain():
    server, url = serve.start(SITE)
    yield url + "/"
    server.shutdown()


@pytest.fixture(scope="session")
def online():
    """The site with the headers and the short addresses it has online."""
    server, url = serve.start(SITE, like_cloudflare=True)
    yield url + "/"
    server.shutdown()


@pytest.fixture(params=["plain", "online"])
def site(request):
    return request.getfixturevalue(request.param)


@pytest.fixture
def new_page(browser):
    """Every call gives a page in a fresh context. Any outside request, failed file or console error fails the test."""
    contexts, problems = [], []

    def make(size=PHONE, **options):
        context = browser.new_context(viewport={"width": size[0], "height": size[1]}, **options)
        contexts.append(context)
        context.route("**/api/count", lambda route: route.fulfill(status=204))

        def check_request(r):
            if not r.url.startswith(("http://127.0.0.1:", "data:", "file:")) or (r.method != "GET" and not r.url.endswith("/api/count")):
                problems.append(f"{r.method} {r.url}")

        context.on("request", check_request)
        context.on("response", lambda r: r.status >= 400 and problems.append(f"{r.status} {r.url}"))
        context.on("requestfailed", lambda r: problems.append(f"failed {r.url}"))
        context.on("console", lambda m: m.type in ("error", "warning") and problems.append(m.text))
        context.on("weberror", lambda e: problems.append(str(e.error)))
        return context.new_page()

    yield make
    for context in contexts:
        context.close()
    assert problems == []


def opacity(page, selector):
    return float(page.eval_on_selector(selector, "e => getComputedStyle(e).opacity"))


def no_sideways_scroll(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")


@pytest.mark.parametrize("size", SIZES, ids=lambda s: f"{s[0]}x{s[1]}")
def test_make_send_open_close(new_page, site, size):
    link = make_link(new_page(size), site)
    assert len(link) < 2000

    page = new_page(size)
    to_code(page, link)
    no_sideways_scroll(page)
    expect(page.locator("#keypad [data-k='ok']")).to_be_in_viewport(ratio=1)
    type_code(page, "10222025")
    expect(page.locator("#codeMsg")).to_contain_text("Subukan ulit")
    assert page.inner_text("#lBody") == ""
    page.wait_for_timeout(700)
    type_code(page, "10232025")
    wait_state(page, "card")

    expect(page.locator("#clkA")).to_contain_text("Lipa")
    expect(page.locator("#clkB")).to_contain_text("Dubai")
    expect(page.locator("#cKm")).to_contain_text("km ang layo natin")
    expect(page.locator("#cDayNum")).to_have_text(re.compile(r"^\d{3}$"))
    scroll_through(page)
    no_sideways_scroll(page)
    for part in ("#scene", "#c-letter", ".c-end"):
        assert page.eval_on_selector(part, "e => getComputedStyle(e.closest('.reveal')).opacity") == "1"
    expect(page.locator("#lBody")).to_contain_text("Alam kong pagod ka")
    expect(page.locator("#lName")).to_have_text("Bea")
    expect(page.locator("#closeBtn")).to_be_in_viewport()
    expect(page.locator("#freeFoot")).to_contain_text("Gawa sa Tayo Pa Rin")

    page.click("#closeBtn")
    expect(page.locator("#againBtn")).to_be_visible(timeout=8000)
    page.click("#againBtn")
    wait_state(page, "card")


def test_works_as_plain_files(new_page):
    link = make_link(new_page(), (SITE / "index.html").as_uri())
    page = new_page()
    open_card(page, link)
    expect(page.locator("#lName")).to_have_text("Bea")


def test_live_preview_and_draft(new_page, site):
    page = new_page(DESKTOP)
    page.goto(site)
    fill(page)
    preview = page.frame_locator("#pv")
    expect(preview.locator("#lBody")).to_contain_text("Alam kong pagod ka")
    page.click("#tabEnv")
    expect(preview.locator("#toName")).to_have_text("Migs")
    page.wait_for_timeout(400)
    page.reload()
    expect(page.locator("#letter")).to_have_value(LETTER)


@pytest.mark.parametrize("size", [PHONE, SMALL], ids=lambda s: f"{s[0]}x{s[1]}")
def test_preview_bar_covers_no_control(new_page, site, size):
    page = new_page(size)
    page.goto(site)
    covered = page.evaluate(
        """() => [...document.querySelectorAll('#form input, #form textarea, #form select, #form label, #makeBtn, #clearBtn')].filter(e => {
            e.scrollIntoView({ block: 'nearest', behavior: 'instant' });
            return e.getBoundingClientRect().bottom > document.querySelector('.pv-bar').getBoundingClientRect().top + 1;
        }).map(e => e.id || e.textContent)"""
    )
    assert covered == []
    page.click("#pvOpen")
    expect(page.locator("#pv")).to_be_visible()
    page.click("#pvClose")
    expect(page.locator("#pv")).to_be_hidden()


def test_copy_button_gives_the_link(new_page, online):
    page = new_page(permissions=["clipboard-read", "clipboard-write"])
    link = make_link(page, online)
    page.click("#copyBtn")
    expect(page.locator("#copyMsg")).to_contain_text("Nakopya na")
    assert page.evaluate("navigator.clipboard.readText()") == link


def test_demo(new_page, site):
    page = new_page()
    page.clock.install(time="2026-12-23T04:00:00Z")
    open_card(page, site + "card.html#demo")
    expect(page.locator("#cDayNum")).to_have_text("427")
    expect(page.locator("#clkA .clk-time")).to_have_text("12:00PM")
    expect(page.locator("#clkB .clk-time")).to_have_text("8:00AM")
    page.clock.run_for(61_000)
    expect(page.locator("#clkA .clk-time")).not_to_have_text("12:00PM")
    expect(page.locator("#lBody .lead")).to_have_count(4)


def test_html_is_shown_as_text(new_page, site):
    attack = "<img src=x onerror=\"document.body.dataset.hit=1\"><script>document.body.dataset.hit=1</script><b>x</b>"
    maker = new_page(DESKTOP)
    link = make_link(maker, site, **{"from": attack[:40], "to": "<b>Migs</b>", "hint": attack[:80], "letter": attack, "signoff": "<i>hi</i>", "p0": attack})
    page = new_page()
    open_card(page, link)
    assert page.inner_text("#lBody").count(attack) == 2
    assert page.inner_text("#cTo") == "Para kay <b>Migs</b>"
    assert page.locator("#app img, #app script, #lBody b, #lSign i").count() == 0
    assert page.evaluate("document.body.dataset.hit") is None
    assert maker.evaluate("document.body.dataset.hit") is None


def test_accents_and_emoji(new_page, site):
    letter = "Mahal kong Señorita, 🥹❤️‍🔥 kumustá ka? 你好, こんにちは 👩🏽‍❤️‍👨🏻 “ñ” Ü"
    link = make_link(new_page(), site, **{"from": "Añejo 🌻", "to": "Zoë-Mäe 💛", "letter": letter})
    page = new_page()
    to_code(page, link)
    assert page.inner_text("#toName") == "Zoë-Mäe 💛"
    type_code(page, "10232025")
    wait_state(page, "card")
    assert page.inner_text("#lBody").strip() == letter
    assert page.inner_text("#lName") == "Añejo 🌻"


def test_very_tall_letter_appears(new_page, site):
    letter = "\n\n".join(["Oo"] * 400)
    link = make_link(new_page(), site, letter=letter)
    page = new_page(SMALL)
    open_card(page, link)
    assert page.evaluate("document.body.scrollHeight") > 20000
    page.evaluate("document.getElementById('c-letter').scrollIntoView({ behavior: 'instant' })")
    page.wait_for_timeout(1000)
    assert opacity(page, "#c-letter") == 1


def test_letter_limits(new_page, site):
    page = new_page()
    page.goto(site)
    fill(page, letter="a" * 2401)
    page.click("#makeBtn")
    expect(page.locator("#letter-msg")).to_contain_text("2,400")
    # emoji take much more room in a link than letters do
    pick = random.Random(1)
    page.fill("#letter", "".join(chr(pick.randrange(0x1F400, 0x1F600)) for _ in range(1600)))
    page.click("#makeBtn")
    expect(page.locator("#letter-msg")).to_contain_text("Masyadong mahaba ang link")
    assert page.is_hidden("#result")


def test_link_length_of_a_real_letter(new_page, site):
    """The longest letter allowed must still make a safe link. Also prints the real maximum."""
    text = (SITE.parent / "tests" / "long_letter.txt").read_text(encoding="utf-8").strip()
    names = {"from": "Maria Añonuevo", "to": "Juan Miguel 💛", "hint": "Saan tayo unang nagkita, at anong araw iyon?"}
    page = new_page()
    link = make_link(page, site, letter=text[:2400], **names)
    longest = page.evaluate(
        """async text => {
            const card = letter => ({ date: '2025-10-23', cityA: 'lipa', cityB: 'dxb', avA: 'a', avB: 'b', letter, prompts: ['', '', '', ''],
                signoff: '', from: 'Maria Añonuevo', to: 'Juan Miguel 💛', hint: 'Saan tayo unang nagkita, at anong araw iyon?' });
            let n = text.length;
            while (await TPR.measure(card(text.slice(0, n))) + TPR.ONLINE_BASE.length > TPR.LINK_SAFE) n -= 5;
            return n;
        }""",
        text,
    )
    print(f"\n2,400 characters make a link of {len(link)}. Longest under 2,000: about {longest} of {len(text)} tested")
    assert len(link) < 2000


def test_broken_links(new_page, site):
    link = make_link(new_page(), site)
    base, _, sealed = link.partition("#")
    changed = sealed[:60] + ("A" if sealed[60] != "A" else "B") + sealed[61:]
    for bad in (sealed[:-20], changed, "%%%", "abc", ""):
        page = new_page()
        page.goto(f"{base}#{bad}")
        wait_state(page, "error")
        expect(page.locator("#errTitle")).to_have_text(re.compile("putol|Walang laman"))
        expect(page.locator("#errMake")).to_be_visible()


def test_missing_and_future_date(new_page, site):
    page = new_page()
    page.goto(site)
    page.click("#makeBtn")
    for name in ("from", "to", "date", "letter"):
        expect(page.locator(f"#{name}-msg")).to_be_visible()
    expect(page.locator("#from")).to_be_focused()  # the page jumps to the first empty field; typing before that lands there
    fill(page, date="2099-01-01")
    expect(page.locator("#from-msg")).to_be_hidden()
    expect(page.locator("#errSummary")).to_be_hidden()
    page.click("#makeBtn")
    expect(page.locator("#date-msg")).to_contain_text("Hindi pa dumarating")


def test_29_february(new_page, site):
    link = make_link(new_page(), site, date="2024-02-29")
    for now, months, day in [("2026-02-28T06:00:00Z", "Happy 2nd anniversary", "731"), ("2026-03-29T06:00:00Z", "Ika-25 na monthsary", "760")]:
        page = new_page()
        page.clock.install(time=now)
        open_card(page, link, "02292024")
        expect(page.locator("#cMon")).to_contain_text(months)
        expect(page.locator("#cEndLine")).to_have_text("Happy anniversary, Migs." if "anniversary" in months else "Happy monthsary, Migs.")
        expect(page.locator("#cDayNum")).to_have_text(day)
    page = new_page()
    to_code(page, link)
    type_code(page, "02292023")  # no such date
    expect(page.locator("#codeMsg")).to_contain_text("Walang ganyang petsa")


GAPS = [  # at 2026-12-23 04:00 UTC. "na" only after a number spoken with apat, anim or siyam at its end
    pytest.param("lipa", "dxb", "4 na oras", id="lipa-dubai-4h"),
    pytest.param("mnl", "ath", "6 na oras", id="manila-athens-6h"),
    pytest.param("tyo", "lon", "9 na oras", id="tokyo-london-9h"),
    pytest.param("mnl", "chi", "14 na oras", id="manila-chicago-14h"),
    pytest.param("mnl", "lax", "16 na oras", id="manila-losangeles-16h"),
    pytest.param("sel", "hnl", "19 na oras", id="seoul-honolulu-19h"),
    pytest.param("ceb", "ruh", "5 oras", id="cebu-riyadh-5h"),
    pytest.param("lipa", "tyo", "1 oras", id="lipa-tokyo-1h"),
    pytest.param("mnl", "lon", "8 oras", id="manila-london-8h"),
    pytest.param("mnl", "nyc", "13 oras", id="manila-newyork-13h"),
    pytest.param("adl", "dxb", "6½ oras", id="adelaide-dubai-6.5h"),
    pytest.param("mnl", "drw", "1½ oras", id="manila-darwin-1.5h"),
    pytest.param("adl", "mnl", "2½ oras", id="adelaide-summer-manila-2.5h"),
    pytest.param("drw", "tyo", "30 minuto", id="darwin-tokyo-30m"),
]


@pytest.mark.parametrize("city_a, city_b, gap", GAPS)
def test_time_gap_wording(new_page, site, city_a, city_b, gap):
    now = "2026-12-23T04:00:00Z"
    maker = new_page()
    maker.clock.install(time=now)
    link = make_link(maker, site, cityA=city_a, cityB=city_b)
    page = new_page()
    page.clock.install(time=now)
    open_card(page, link)
    # the maker and the card say it the same way, word for word
    said = re.compile(r"(?:^|[ .])([\d½]+(?: na)? (?:oras|minuto)(?: at \d+ minuto)?) ang pagitan")
    assert said.search(maker.inner_text("#cityInfo")).group(1) == gap
    assert said.search(page.inner_text("#cGap")).group(1) == gap


def test_time_apart_words(new_page, site):
    page = new_page()
    page.goto(site + "card.html#demo")
    words = page.evaluate("[...Array(27).keys()].map(h => TPR.timeApart(h * 60))")
    assert [w for w in words if " na " in w] == ["4 na oras", "6 na oras", "9 na oras", "14 na oras", "16 na oras", "19 na oras", "24 na oras", "26 na oras"]
    assert page.evaluate("[270, 30, 285, 45].map(TPR.timeApart)") == ["4½ oras", "30 minuto", "4 na oras at 45 minuto", "45 minuto"]


def test_day_first_and_keyboard(new_page, site):
    link = make_link(new_page(), site)
    page = new_page(DESKTOP)
    page.goto(link)
    wait_state(page, "env")
    page.focus("#envBtn")
    page.keyboard.press("Enter")
    page.keyboard.type("23102025", delay=30)
    wait_state(page, "card")


def test_reduced_motion(new_page, site):
    page = new_page(reduced_motion="reduce")
    open_card(page, site + "card.html#demo")
    assert opacity(page, "#c-letter") == 1
    page.click("#closeBtn")
    expect(page.locator("#againBtn")).to_be_visible()


# ---------------- what goes online ----------------
def png_chunks(data):
    names, at = set(), 8
    while at < len(data):
        names.add(data[at + 4:at + 8])
        at += 12 + int.from_bytes(data[at:at + 4], "big")
    return names


def jpeg_parts(data):
    """Marker bytes of a JPEG's header parts, and its size from the frame part."""
    names, size, at = set(), None, 2
    while at + 4 <= len(data) and data[at] == 0xFF and data[at + 1] != 0xDA:
        names.add(data[at + 1])
        if data[at + 1] == 0xC0:
            size = (int.from_bytes(data[at + 7:at + 9], "big"), int.from_bytes(data[at + 5:at + 7], "big"))
        at += 2 + int.from_bytes(data[at + 2:at + 4], "big")
    return names, size


def test_files_and_headers(new_page, online):
    for file in SITE.rglob("*"):
        if file.suffix == ".png":
            assert png_chunks(file.read_bytes()) <= {b"IHDR", b"sRGB", b"IDAT", b"IEND"}, f"{file} carries metadata"
        elif file.suffix == ".jpg":
            assert jpeg_parts(file.read_bytes())[0] <= {0xE0, 0xE2, 0xDB, 0xC0, 0xC4}, f"{file} carries metadata"

    page = new_page()
    response = page.goto(online + "card.html#demo")
    assert response.url.startswith(online + "card")
    assert response.headers["x-robots-tag"] == "noindex"
    policy = response.headers["content-security-policy"]
    assert "default-src 'none'" in policy and "connect-src 'self'" in policy and "unsafe" not in policy
    page.goto(online)
    page.click("a[href='privacy.html']")
    expect(page.locator("h1")).to_have_text("Privacy at mga patakaran")
    page.wait_for_load_state("networkidle")  # the icon may still be loading, and closing the page would count it as failed


def test_link_previews(new_page, online):
    """Chat apps show og:image. A letter's picture names no cities, the maker has its own, and both stay small for WhatsApp."""
    page = new_page()
    pictures = {}
    for address, name in (("card.html#demo", "preview-card.jpg"), ("", "preview-maker.jpg")):
        page.goto(online + address, wait_until="networkidle")  # let the icon and fonts finish: closing a page mid-load counts them as failed
        assert page.get_attribute('meta[property="og:image"]', "content") == f"https://tayoparin.pages.dev/assets/img/{name}"
        response = page.request.get(online + "assets/img/" + name)
        data = response.body()
        assert response.ok and response.headers["content-type"] == "image/jpeg"
        assert jpeg_parts(data)[1] == (1200, 630) and len(data) < 100_000
        pictures[name] = data
    assert pictures["preview-card.jpg"] != pictures["preview-maker.jpg"]


def test_reply_fills_the_names_but_not_the_date(new_page, site):
    link = make_link(new_page(), site, date="2024-02-29")
    page = new_page()
    open_card(page, link, "02292024")
    page.click("#replyBtn")
    page.wait_for_url("**/*#form")
    expect(page.locator("#from")).to_have_value("Migs")
    expect(page.locator("#to")).to_have_value("Bea")
    expect(page.locator("#date")).to_have_value("")
    assert "2024-02-29" not in page.evaluate("JSON.stringify(sessionStorage)")


def test_reply_keeps_a_letter_that_is_being_written(new_page, site):
    link = make_link(new_page(), site, date="2024-02-29")
    page = new_page()
    page.goto(site)
    page.fill("#to", "Ana")
    page.fill("#letter", "Hindi pa tapos")
    page.wait_for_timeout(500)  # the draft is saved a moment after typing
    open_card(page, link, "02292024")
    page.click("#replyBtn")
    page.wait_for_url("**/*#form")
    expect(page.locator("#letter")).to_have_value("Hindi pa tapos")


def test_skip_link_keeps_the_letter_open(new_page, site):
    link = make_link(new_page(), site, date="2024-02-29")
    page = new_page()
    open_card(page, link, "02292024")
    page.locator(".skip").focus()
    page.keyboard.press("Enter")
    expect(page.locator("#c-letter")).to_be_focused()
    assert page.url.split("#")[1] == link.split("#")[1]


def test_clear_also_forgets_the_link(new_page, site):
    page = new_page()
    make_link(page, site)
    page.on("dialog", lambda dialog: dialog.accept())
    page.evaluate("document.getElementById('clearBtn').click()")
    expect(page.locator("#linkOut")).to_have_value("")
    assert page.get_attribute("#openBtn", "href") is None


# ---------------- the daily counter ----------------
def test_counter_sends_one_word_per_step(new_page, online):
    maker = new_page()
    sent = []
    maker.context.on("request", lambda r: r.method == "POST" and sent.append((r.url, r.post_data, r.headers.get("cookie"))))
    link = make_link(maker, online)
    open_card(maker.context.new_page(), link)
    open_card(maker.context.new_page(), online + "card.html#demo")
    address = online + "api/count"
    assert sent == [(address, "maker", None), (address, "made", None), (address, "read", None)]


def test_counter_keeps_only_day_word_and_number(new_page, online):
    page = new_page()
    page.goto(online + "card.html#demo")
    writes = page.evaluate("""async () => {
        const worker = (await import('/_worker.js')).default;
        const writes = [];
        const COUNTS = { prepare: sql => ({ bind: (...values) => ({ run: async () => { writes.push(values); } }) }) };
        for (const body of ['made', 'read', 'hello', 'Migs'])
            await worker.fetch(new Request(location.origin + '/api/count', { method: 'POST', body }), { COUNTS });
        return writes;
    }""")
    assert [word for _, word in writes] == ["made", "read"]
    assert all(re.fullmatch(r"\d{4}-\d\d-\d\d", day) for day, _ in writes)
