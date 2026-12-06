use std::future::Future;

pub struct Response {
    pub status: u16,
    pub body: Vec<u8>,
}

impl Response {
    pub fn ok(&self) -> bool {
        (200..300).contains(&self.status)
    }
}

/// The GET requests media downloads make, so tests can answer them without a network.
pub trait Http: Send + Sync {
    fn get(
        &self,
        url: &str,
        bearer: Option<&str>,
    ) -> impl Future<Output = Result<Response, String>> + Send;
}

pub fn client() -> reqwest::Client {
    let builder =
        reqwest::Client::builder().user_agent(concat!("Pocketsync/", env!("CARGO_PKG_VERSION")));
    #[cfg(target_os = "android")]
    let builder = builder.use_preconfigured_tls(android_tls());
    builder.build().expect("the HTTP client builds")
}

/// The blocking client downloads such as emulator installs use, with the same TLS setup.
pub fn blocking_client() -> reqwest::blocking::Client {
    let builder = reqwest::blocking::Client::builder()
        .user_agent(concat!("Pocketsync/", env!("CARGO_PKG_VERSION")));
    #[cfg(target_os = "android")]
    let builder = builder.use_preconfigured_tls(android_tls());
    builder.build().expect("the HTTP client builds")
}

/// reqwest checks certificates with rustls-platform-verifier, which on Android panics unless the
/// app hands it a JVM context first. Mozilla's root store, bundled in the binary, needs none.
#[cfg(target_os = "android")]
fn android_tls() -> rustls::ClientConfig {
    let roots = rustls::RootCertStore {
        roots: webpki_roots::TLS_SERVER_ROOTS.to_vec(),
    };
    rustls::ClientConfig::builder_with_provider(std::sync::Arc::new(
        rustls::crypto::aws_lc_rs::default_provider(),
    ))
    .with_safe_default_protocol_versions()
    .expect("rustls supports its default protocol versions")
    .with_root_certificates(roots)
    .with_no_client_auth()
}

impl Http for reqwest::Client {
    async fn get(&self, url: &str, bearer: Option<&str>) -> Result<Response, String> {
        let accept = if url.starts_with("https://api.github.com/") {
            "application/vnd.github+json"
        } else {
            "*/*"
        };
        let mut request = reqwest::Client::get(self, url).header("Accept", accept);
        if let Some(token) = bearer {
            request = request.bearer_auth(token);
        }
        let response = request.send().await.map_err(|err| err.to_string())?;
        let status = response.status().as_u16();
        let body = response.bytes().await.map_err(|err| err.to_string())?;
        Ok(Response {
            status,
            body: body.to_vec(),
        })
    }
}
