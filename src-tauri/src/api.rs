use serde::Serialize;

/// The renderer's `ApiResult<T>`: `{ success: true, data }` or `{ success: false, error, userMessage }`.
#[derive(Debug, Serialize, PartialEq)]
#[serde(untagged)]
pub enum ApiResult<T> {
    Success {
        success: bool,
        data: T,
    },
    Failure {
        success: bool,
        error: String,
        #[serde(rename = "userMessage")]
        user_message: String,
    },
}

impl<T> ApiResult<T> {
    pub fn ok(data: T) -> Self {
        Self::Success {
            success: true,
            data,
        }
    }

    pub fn fail(error: impl Into<String>, user_message: impl Into<String>) -> Self {
        Self::Failure {
            success: false,
            error: error.into(),
            user_message: user_message.into(),
        }
    }
}

pub fn now_ms() -> i64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map_or(0, |elapsed| elapsed.as_millis() as i64)
}
