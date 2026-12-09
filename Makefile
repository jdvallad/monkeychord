SHELL := /usr/bin/env bash
.DEFAULT_GOAL := help

PORT ?= 5173
URL := http://localhost:$(PORT)
PID_FILE := .monkeychord.pid
LOG_FILE := .monkeychord.log

# Resolve Node binary (PATH -> nvm -> /usr/local/bin -> /tmp/node)
define FIND_NODE
$$(command -v node 2>/dev/null || ls -1d $$HOME/.nvm/versions/node/*/bin/node /usr/local/bin/node /tmp/node/bin/node 2>/dev/null | tail -n 1)
endef

.PHONY: help start up launch stop close down restart status dev serve open logs test build clean

help: ## Show available commands
	@echo ""
	@echo "monkeychord Makefile (default PORT=$(PORT))"
	@echo "------------------------------------------"
	@grep -E '^[a-zA-Z_-]+:.*?## ' $(MAKEFILE_LIST) | awk 'BEGIN {FS = ":.*?## "}; {printf "  make %-10s %s\n", $$1, $$2}'
	@echo ""

start: ## Launch the WebUI in the background
	@if [ -f "$(PID_FILE)" ] && kill -0 "$$(cat $(PID_FILE))" 2>/dev/null; then \
		echo "monkeychord is already running (PID $$(cat $(PID_FILE))) at $(URL)"; \
		exit 0; \
	fi
	@rm -f "$(PID_FILE)"
	@if lsof -tiTCP:$(PORT) -sTCP:LISTEN >/dev/null 2>&1; then \
		echo "Port $(PORT) is already in use (PID $$(lsof -tiTCP:$(PORT) -sTCP:LISTEN | tr '\n' ' ')). Run 'make stop' first or use PORT=<num>."; \
		exit 1; \
	fi
	@NODE_BIN="$(FIND_NODE)"; \
	if [ -n "$$NODE_BIN" ] && [ -f "./node_modules/vite/bin/vite.js" ]; then \
		echo "Starting monkeychord (Vite dev server)..."; \
		nohup "$$NODE_BIN" ./node_modules/vite/bin/vite.js --port $(PORT) > "$(LOG_FILE)" 2>&1 < /dev/null & \
		echo $$! > "$(PID_FILE)"; \
	elif [ -f "./dist/index.html" ]; then \
		echo "Starting monkeychord (static dist server via python3)..."; \
		nohup python3 -m http.server -d dist $(PORT) > "$(LOG_FILE)" 2>&1 < /dev/null & \
		echo $$! > "$(PID_FILE)"; \
	else \
		echo "Error: neither Node.js+node_modules nor dist/index.html was found."; \
		exit 1; \
	fi
	@for i in $$(seq 1 25); do \
		ACTUAL_URL="$$(grep -oE 'http://localhost:[0-9]+' "$(LOG_FILE)" 2>/dev/null | head -n 1 || true)"; \
		if [ -n "$$ACTUAL_URL" ]; then \
			echo "monkeychord is live at $$ACTUAL_URL (PID $$(cat $(PID_FILE)), logs: $(LOG_FILE))"; \
			exit 0; \
		fi; \
		if curl -fsS "$(URL)/" >/dev/null 2>&1 || grep -q "Serving HTTP" "$(LOG_FILE)" 2>/dev/null; then \
			echo "monkeychord is live at $(URL) (PID $$(cat $(PID_FILE)), logs: $(LOG_FILE))"; \
			exit 0; \
		fi; \
		if ! kill -0 "$$(cat $(PID_FILE))" 2>/dev/null; then \
			echo "Server exited unexpectedly. Last log lines:"; \
			tail -n 20 "$(LOG_FILE)" || true; \
			rm -f "$(PID_FILE)"; \
			exit 1; \
		fi; \
		sleep 0.2; \
	done; \
	echo "Server started (PID $$(cat $(PID_FILE))), check $(LOG_FILE) if $(URL) is not ready yet."

up: start ## Alias for 'start'
launch: start ## Alias for 'start'

stop: ## Close the running WebUI server
	@STOPPED=0; \
	if [ -f "$(PID_FILE)" ]; then \
		PID="$$(cat "$(PID_FILE)")"; \
		if kill -0 "$$PID" 2>/dev/null; then \
			kill "$$PID" 2>/dev/null || true; \
			for i in $$(seq 1 15); do \
				kill -0 "$$PID" 2>/dev/null || break; \
				sleep 0.1; \
			done; \
			kill -0 "$$PID" 2>/dev/null && kill -9 "$$PID" 2>/dev/null || true; \
			echo "Stopped monkeychord (PID $$PID)."; \
			STOPPED=1; \
		fi; \
		rm -f "$(PID_FILE)"; \
	fi; \
	PIDS="$$(lsof -tiTCP:$(PORT) -sTCP:LISTEN 2>/dev/null || true)"; \
	if [ -n "$$PIDS" ]; then \
		kill $$PIDS 2>/dev/null || true; \
		sleep 0.3; \
		PIDS2="$$(lsof -tiTCP:$(PORT) -sTCP:LISTEN 2>/dev/null || true)"; \
		[ -n "$$PIDS2" ] && kill -9 $$PIDS2 2>/dev/null || true; \
		echo "Stopped listener(s) on port $(PORT): $$PIDS"; \
		STOPPED=1; \
	fi; \
	if [ "$$STOPPED" -eq 0 ]; then \
		echo "monkeychord is not running on port $(PORT)."; \
	fi

close: stop ## Alias for 'stop'
down: stop ## Alias for 'stop'

restart: stop start ## Restart the background WebUI server

status: ## Check if the WebUI server is running
	@ACTUAL_URL="$$(grep -oE 'http://localhost:[0-9]+' "$(LOG_FILE)" 2>/dev/null | head -n 1 || true)"; \
	SHOW_URL="$${ACTUAL_URL:-$(URL)}"; \
	if [ -f "$(PID_FILE)" ] && kill -0 "$$(cat $(PID_FILE))" 2>/dev/null; then \
		echo "Running (PID $$(cat $(PID_FILE))) at $$SHOW_URL"; \
	elif lsof -tiTCP:$(PORT) -sTCP:LISTEN >/dev/null 2>&1; then \
		echo "Port $(PORT) active (PID $$(lsof -tiTCP:$(PORT) -sTCP:LISTEN | tr '\n' ' ')) at $(URL)"; \
	else \
		echo "Stopped (port $(PORT) is free)"; \
	fi

dev: ## Run Vite dev server in the foreground (Ctrl+C to close)
	@NODE_BIN="$(FIND_NODE)"; \
	if [ -n "$$NODE_BIN" ] && [ -f "./node_modules/vite/bin/vite.js" ]; then \
		exec "$$NODE_BIN" ./node_modules/vite/bin/vite.js --port $(PORT); \
	elif [ -f "./dist/index.html" ]; then \
		echo "Node not found; serving dist/ via python3 on $(URL)"; \
		exec python3 -m http.server -d dist $(PORT); \
	else \
		echo "Error: neither Node.js nor dist/index.html found."; \
		exit 1; \
	fi

serve: ## Serve the built static dist/ bundle in the foreground via Python
	@test -f "./dist/index.html" || (echo "dist/index.html missing; run 'make build' first." && exit 1)
	@echo "Serving static dist/ at $(URL) (Ctrl+C to close)"
	@python3 -m http.server -d dist $(PORT)

open: ## Open the WebUI URL in your browser
	@ACTUAL_URL="$$(grep -oE 'http://localhost:[0-9]+' "$(LOG_FILE)" 2>/dev/null | head -n 1 || true)"; \
	SHOW_URL="$${ACTUAL_URL:-$(URL)}"; \
	if command -v wslview >/dev/null 2>&1; then \
		wslview "$$SHOW_URL"; \
	elif command -v cmd.exe >/dev/null 2>&1; then \
		cmd.exe /c start "" "$$SHOW_URL" >/dev/null 2>&1; \
	elif command -v xdg-open >/dev/null 2>&1; then \
		xdg-open "$$SHOW_URL" >/dev/null 2>&1 & \
	elif command -v open >/dev/null 2>&1; then \
		open "$$SHOW_URL"; \
	else \
		echo "Open this URL in Chrome/Edge: $$SHOW_URL"; \
	fi

logs: ## Follow background server logs
	@test -f "$(LOG_FILE)" || touch "$(LOG_FILE)"
	@tail -n 50 -f "$(LOG_FILE)"

test: ## Run the Vitest test suite
	@NODE_BIN="$(FIND_NODE)"; \
	[ -n "$$NODE_BIN" ] || (echo "Error: Node.js is required for 'make test'." && exit 1); \
	"$$NODE_BIN" ./node_modules/vitest/vitest.mjs run

build: ## Typecheck and rebuild the production dist/ bundle
	@NODE_BIN="$(FIND_NODE)"; \
	[ -n "$$NODE_BIN" ] || (echo "Error: Node.js is required for 'make build'." && exit 1); \
	"$$NODE_BIN" ./node_modules/typescript/bin/tsc -b && "$$NODE_BIN" ./node_modules/vite/bin/vite.js build

clean: stop ## Stop server and remove runtime PID/log files and tsbuildinfo
	@rm -f "$(PID_FILE)" "$(LOG_FILE)" tsconfig.app.tsbuildinfo tsconfig.node.tsbuildinfo
