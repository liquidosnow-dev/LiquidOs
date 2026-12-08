package com.liquidos.substrate

import java.net.URI

/**
 * Fail-closed ingress URI and substrate metadata validator packaged inside
 * the :liquidos-substrate Android Library (.aar).
 */
object LiquidSubstrateBridge {
    private val ALLOWED_HOSTS = setOf("liquidos.one", "www.liquidos.one", "127.0.0.1")
    private val SHA256_REGEX = Regex("^([0-9A-F]{2}:){31}[0-9A-F]{2}$")

    data class IngressValidationResult(
        val allowed: Boolean,
        val reason: String,
    )

    fun validateIngressUri(rawUri: String): IngressValidationResult {
        val trimmed = rawUri.trim()
        if (trimmed.isEmpty() || trimmed.length > 2048) {
            return IngressValidationResult(false, "Empty or oversized URI rejected fail-closed")
        }
        return try {
            val parsed = URI(trimmed)
            val scheme = parsed.scheme?.lowercase() ?: ""
            val host = parsed.host?.lowercase() ?: ""

            if (scheme != "https" && !(scheme == "http" && host == "127.0.0.1")) {
                return IngressValidationResult(false, "Disallowed scheme '$scheme' rejected fail-closed")
            }
            if (host !in ALLOWED_HOSTS) {
                return IngressValidationResult(false, "Untrusted host '$host' rejected fail-closed")
            }
            if (!parsed.rawUserInfo.isNullOrEmpty()) {
                return IngressValidationResult(false, "Embedded credentials in URI rejected fail-closed")
            }
            IngressValidationResult(true, "Verified ingress URI")
        } catch (_: Exception) {
            IngressValidationResult(false, "Malformed URI rejected fail-closed")
        }
    }

    fun isValidPlaySigningFingerprint(fingerprint: String): Boolean =
        SHA256_REGEX.matches(fingerprint.trim().uppercase())
}
