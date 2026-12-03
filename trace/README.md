# Image trace engine

`baja_trace.wasm` is VectorCraft's Image Trace (github.com/storytold/vectorcraft,
MIT OR Apache-2.0) compiled to WebAssembly, behind a three-function wrapper
(`src/lib.rs`: `bt_alloc`, `bt_free`, `bt_trace`). The prebuilt file is
committed, so building the app doesn't need Rust.

To rebuild it (Rust 1.85 or newer):

```
rustup target add wasm32-unknown-unknown
cargo build --release --target wasm32-unknown-unknown
cp target/wasm32-unknown-unknown/release/baja_trace.wasm .
```

After changing dependencies here, regenerate `legal/THIRD-PARTY-NOTICES.txt`
with `python tools/notices.py`.
