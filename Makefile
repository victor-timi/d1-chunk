.DEFAULT_GOAL := help
.PHONY: help install guards verify drizzle drizzle-versions

DRIZZLE_VERSIONS := 0.36.4 0.45.4 1.0.0-rc.6

help:             ## Show this help
	@grep -E '^[a-z-]+:.*## ' $(MAKEFILE_LIST) | awk -F':.*## ' '{printf "  %-18s %s\n", $$1, $$2}'

install:          ## Install dependencies from the lockfile
	npm ci

guards:           ## Fast offline checks: lint, typecheck and the test suite
	npm run lint
	npm run typecheck
	npm test

verify: guards    ## The gate, exactly what CI runs: guards, build and package checks
	npm run build
	npm run package-check
	npm pack --dry-run

drizzle:          ## Typecheck and test on one Drizzle version without saving it. DRIZZLE=version
	@test -n "$(DRIZZLE)" || { echo "Set DRIZZLE, for example make drizzle DRIZZLE=0.36.4"; exit 1; }
	npm install --no-save drizzle-orm@$(DRIZZLE)
	npm run typecheck
	npm test

drizzle-versions: ## Run the drizzle check on every supported version, then restore the lockfile
	@set -e; for version in $(DRIZZLE_VERSIONS); do $(MAKE) drizzle DRIZZLE=$$version; done
	npm ci
