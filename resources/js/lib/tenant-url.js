export function tenantUrl(slug, centralDomain, path = '/') {
    if (typeof window === 'undefined') {
        return path;
    }

    const port = window.location.port ? `:${window.location.port}` : '';

    return `${window.location.protocol}//${slug}.${centralDomain}${port}${path}`;
}
