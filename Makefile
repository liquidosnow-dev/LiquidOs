PKG ?= com.liquidos.one
AAB ?= android/app/build/outputs/bundle/release/app-release.aab
BASE_URL ?= http://127.0.0.1:3000
HARNESS := scripts/playstore/run_all_gates.sh
K6_SCRIPT := scripts/playstore/gate4_5_9_stress.js
ARTIFACT_DIR := artifacts/playstore

.PHONY: all static device api checklist ci clean

all: static device api

static:
	@mkdir -p "$(ARTIFACT_DIR)"
	@chmod +x "$(HARNESS)"
	@"./$(HARNESS)" static "$(AAB)"

device:
	@mkdir -p "$(ARTIFACT_DIR)"
	@chmod +x "$(HARNESS)"
	@"./$(HARNESS)" device "$(PKG)" "$(AAB)"

api:
	@command -v k6 >/dev/null 2>&1 || { echo "[FAIL] k6 not installed. See https://grafana.com/docs/k6/latest/set-up/install-k6/"; exit 1; }
	@k6 run --env BASE_URL="$(BASE_URL)" "$(K6_SCRIPT)"

checklist:
	@test -f docs/PLAYSTORE_GATE10_CHECKLIST.md && cat docs/PLAYSTORE_GATE10_CHECKLIST.md

ci: static api
	@npm run test:predelivery

clean:
	@rm -f "$(ARTIFACT_DIR)/monkey_fuzz.log" "$(ARTIFACT_DIR)/tcpdump_preconsent.pcap" "$(AAB).sha256"
