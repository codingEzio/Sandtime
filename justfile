dev:
    deno task preview
test:
    @python3 -B "../Z-Platform/checkout_test.py" sandtime
lint:
    deno check src/main.ts scripts/build.ts scripts/serve.ts
build:
    deno task build
install:
    @test -s dist/index.html && test -s dist/app.js
    @echo "The launchd command serves dist in place. Activate with zp apply sandtime."
clean:
    @echo "Keep the active dist and browser data. The bundler cleans its own temporary files."
