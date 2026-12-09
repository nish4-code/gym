import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

export const roleLabels = {
    admin: 'Administrador',
    manager: 'Gerente',
    reception: 'Recepción',
    trainer: 'Entrenador',
    member: 'Socio',
};

const roleStyles = {
    admin: 'border-primary/25 bg-primary/10 text-primary',
    manager: 'border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300',
    reception: 'border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    trainer: 'border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300',
    member: 'border-border bg-muted text-muted-foreground',
};

export function RoleBadge({ role, label, className }) {
    return (
        <Badge variant="outline" className={cn(roleStyles[role] ?? roleStyles.member, className)}>
            {label ?? role}
        </Badge>
    );
}
