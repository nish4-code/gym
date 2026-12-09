export function formatCurrency(cents) {
    return new Intl.NumberFormat('es-PE', {
        style: 'currency',
        currency: 'PEN',
    }).format((cents ?? 0) / 100);
}

export function formatDate(value) {
    if (!value) {
        return 'Sin fecha';
    }

    const normalized = value.length > 10 ? value.slice(0, 10) : value;

    return new Date(`${normalized}T00:00:00`).toLocaleDateString('es-PE');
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

    return new Date(value).toLocaleString('es-PE', {
        dateStyle: 'short',
        timeStyle: 'short',
    });
}
