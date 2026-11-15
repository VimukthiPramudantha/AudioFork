pub mod devices;
pub mod router;
pub mod sessions;

// Public re-exports and COM initialization helper
pub fn init_com() -> Result<(), String> {
    // Helper to ensure COM is initialized per-thread if needed
    Ok(())
}
