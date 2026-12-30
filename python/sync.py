import json, os, pathlib, sys, time, urllib.error, urllib.request

STATE = pathlib.Path("state.json")

def apply(state, page):
    for m in page.get("messages", []):
        key = f'{m["data"]["orbistatsId"]}:{m["data"]["dataType"]}'
        order = m.get("version", m.get("id"))
        old = state["records"].get(key)
        if old and order <= old["order"]:
            continue
        state["records"][key] = {"order": order, "data": m["data"]}
    state["cursor"] = page.get("cursor", state["cursor"])
    return state

def main():
    base, key = os.getenv("ORBISTATS_BASE_URL"), os.getenv("ORBISTATS_KEY")
    state = {"cursor": 0, "records": {}}
    if not base or not key:
        sample = pathlib.Path(__file__).parent.parent / "sample-data" / "pages.json"
        for page in json.loads(sample.read_text()):
            apply(state, page)
        return print(json.dumps(state, indent=2))
    if STATE.exists():
        state = json.loads(STATE.read_text())
    wait = 5
    while True:
        full = False
        try:
            req = urllib.request.Request(
                f'{base}/api/customer/provider-data?limit=1000&since={state["cursor"]}',
                headers={"X-Customer-Key": key})
            with urllib.request.urlopen(req, timeout=15) as res:
                page = json.load(res)
            tmp = STATE.with_suffix(".tmp")
            tmp.write_text(json.dumps(apply(state, page)))
            tmp.replace(STATE)
            full, wait = len(page.get("messages", [])) == 1000, 5
            print("cursor", state["cursor"])
        except urllib.error.HTTPError as e:
            if e.code in (401, 403):
                sys.exit(f"HTTP {e.code}: check your key")
            print(e); wait = min(wait * 2, 60)
        except (OSError, ValueError) as e:
            print(e); wait = min(wait * 2, 60)
        if not full:
            time.sleep(wait)

if __name__ == "__main__":
    main()
