import "server-only";
import { headers } from "next/headers";
import config from "@/lib/config";

const stripTrailingSlash = (url: string) => url.replace(/\/+$/, "");

// Base URL for links and callbacks (verification/reset emails, workflow
// trigger). Falls back to the local API URL, then to the request host,
// so links work in local development.
export const getBaseUrl = async () => {
    const configuredUrl = config.env.prodApiEndpoint || config.env.apiEndpoint;
    if (configuredUrl) return stripTrailingSlash(configuredUrl);

    const requestHeaders = await headers();
    const host = requestHeaders.get("host");
    if (!host) return "http://localhost:3000";

    const isLocal = host.startsWith("localhost") || host.startsWith("127.0.0.1");
    const proto = requestHeaders.get("x-forwarded-proto") || (isLocal ? "http" : "https");
    return `${proto}://${host}`;
};
