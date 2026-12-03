//! Minimal C-ABI WebAssembly wrapper around `vectorcraft-trace` for the Baja FCM Cutting Tool.
//! JS calls `bt_alloc`, copies RGBA pixels and a JSON settings string in, calls `bt_trace`, and reads
//! back a length-prefixed JSON result: `{ "paths": [{ "d", "color", "stroke" }], "palette", "worked" }`.
use serde_json::{Map, Value, json};
use vectorcraft_trace::{Raster, TraceParams, preset, trace_within};

#[unsafe(no_mangle)]
pub extern "C" fn bt_alloc(n: usize) -> *mut u8 {
    let mut v = Vec::<u8>::with_capacity(n.max(1));
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p
}

#[unsafe(no_mangle)]
pub extern "C" fn bt_free(p: *mut u8, n: usize) {
    if !p.is_null() {
        unsafe { drop(Vec::from_raw_parts(p, 0, n.max(1))) };
    }
}

fn params_from(json: &str) -> Result<TraceParams, String> {
    let v: Value = serde_json::from_str(json).map_err(|e| e.to_string())?;
    let obj = v.as_object().cloned().unwrap_or_default();
    let base = match obj.get("preset").and_then(|p| p.as_str()) {
        Some(name) => preset(name).ok_or_else(|| format!("unknown preset {name}"))?,
        None => TraceParams::default(),
    };
    let mut merged: Map<String, Value> = match serde_json::to_value(&base).map_err(|e| e.to_string())? {
        Value::Object(m) => m,
        _ => Map::new(),
    };
    for (k, val) in obj {
        if k != "preset" {
            merged.insert(k, val);
        }
    }
    serde_json::from_value(Value::Object(merged)).map_err(|e| e.to_string())
}

fn run(rgba: Vec<u8>, w: u32, h: u32, params: &str) -> Value {
    let params = match params_from(params) {
        Ok(p) => p,
        Err(e) => return json!({ "error": e }),
    };
    let img = match Raster::new(w, h, rgba) {
        Ok(i) => i,
        Err(e) => return json!({ "error": e.to_string() }),
    };
    match trace_within(&img, &params, 400_000) {
        Ok(res) => {
            let paths: Vec<Value> = res
                .paths
                .iter()
                .map(|p| {
                    json!({
                        "d": p.path.to_bezpath().to_svg(),
                        "color": format!("#{:02x}{:02x}{:02x}", p.color[0], p.color[1], p.color[2]),
                        "stroke": p.stroke,
                        "pixels": p.pixels,
                    })
                })
                .collect();
            let palette: Vec<String> = res.palette.iter().map(|c| format!("#{:02x}{:02x}{:02x}", c[0], c[1], c[2])).collect();
            json!({ "paths": paths, "palette": palette, "worked": res.worked_at, "anchors": res.anchor_count() })
        }
        Err(e) => json!({ "error": e.to_string() }),
    }
}

/// Trace `w`×`h` RGBA pixels at `px` with the JSON settings at `sp`. Returns a buffer: 4-byte
/// little-endian length, then UTF-8 JSON. Free it with `bt_free(ptr, len + 4)`.
#[unsafe(no_mangle)]
pub extern "C" fn bt_trace(px: *mut u8, plen: usize, w: u32, h: u32, sp: *mut u8, slen: usize) -> *mut u8 {
    let rgba = unsafe { Vec::from_raw_parts(px, plen, plen.max(1)) };
    let settings = unsafe { Vec::from_raw_parts(sp, slen, slen.max(1)) };
    let s = String::from_utf8_lossy(&settings).into_owned();
    drop(settings);
    let out = run(rgba, w, h, &s).to_string().into_bytes();
    let mut buf = Vec::with_capacity(out.len() + 4);
    buf.extend_from_slice(&(out.len() as u32).to_le_bytes());
    buf.extend_from_slice(&out);
    let p = buf.as_mut_ptr();
    std::mem::forget(buf);
    p
}
