# AeroSync build and development tasks.
#
# Run `make` or `make help` for the available targets. Every recipe is a plain command that
# sh and cmd both understand, so this works from PowerShell too.

.DEFAULT_GOAL := help

.PHONY: help
help: ## Show this help
	@node -e "for (const line of require('fs').readFileSync('Makefile', 'utf8').split('\n')) { const m = line.match(/^([a-z-]+):.*?## (.+)/); if (m) console.log('  ' + m[1].padEnd(10) + m[2]) }"

## --- build ---------------------------------------------------------------

.PHONY: deps
deps: ## Install the dependencies from package-lock.json
	npm ci

.PHONY: run
run: ## Start the app from the source tree
	npm start

.PHONY: package
package: ## Build the unpacked app into dist/
	npm run pack

.PHONY: clean
clean: ## Remove build artefacts
	node -e "require('fs').rmSync('dist', { recursive: true, force: true })"

## --- verify --------------------------------------------------------------

.PHONY: check
check: lint test smoke ui-test package ## Run every check CI runs, apart from vuln

.PHONY: lint
lint: ## Run ESLint
	npm run lint

.PHONY: test
test: ## Run the unit tests
	npm test

.PHONY: smoke
smoke: ## Start the app in a hidden window
	npm run smoke

.PHONY: ui-test
ui-test: ## Click through the page in a hidden window, without a server
	npm run test:ui

# Only what ships: a finding in a build tool never reaches a user's machine, and failing on
# those would teach people to ignore this check.
.PHONY: vuln
vuln: ## Check Electron and the runtime dependencies for known vulnerabilities
	npm audit --omit=dev --audit-level=moderate
	npm run vuln
