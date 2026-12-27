# AeroSync development tasks.
# Every recipe is a single plain command, so this also runs from PowerShell.

.DEFAULT_GOAL := help
.PHONY: help deps test smoke pack check

help: ## Show this help
	@echo make deps    Install the dependencies
	@echo make test    Run the tests that need no window
	@echo make smoke   Start the app in a hidden window
	@echo make pack    Build the unpacked app into dist/
	@echo make check   Run every check CI runs

deps: ## Install the dependencies
	npm ci

test: ## Run the tests that need no window
	npm test

smoke: ## Start the app in a hidden window
	npm run smoke

pack: ## Build the unpacked app into dist/
	npm run pack

check: test smoke pack ## Run every check CI runs
