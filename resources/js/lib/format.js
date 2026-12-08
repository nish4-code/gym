export function formatCurrency(cents) {
    return new Intl.NumberFormat('es-ES', {
        style: 'currency',
        currency: 'EUR',
    }).format((cents ?? 0) / 100);
}

export function formatDate(value) {
    if (!value) {
        return 'Sin fecha';
    }

    const normalized = value.length > 10 ? value.slice(0, 10) : value;

    return new Date(`${normalized}T00:00:00`).toLocaleDateString('es-ES');
}

export function addDays(value, days) {
    if (!value) {
        return '';
    }

    const date = new Date(`${value}T00:00:00`);
    date.setDate(date.getDate() + days);

    return date.toISOString().slice(0, 10);
}

export function formatDateTime(value) {
    if (!value) {
        return 'Sin fecha';
    }

    return new Date(value).toLocaleString('es-ES', {
        dateStyle: 'short',
        timeStyle: 'short',
    });
}
