import { CalendarClock, IdCard, Phone, StickyNote } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatCurrency, formatDate } from '@/lib/format';

const genderOptions = [
    { value: 'unspecified', label: 'Sin especificar' },
    { value: 'female', label: 'Femenino' },
    { value: 'male', label: 'Masculino' },
    { value: 'other', label: 'Otro' },
];

function Error({ message }) {
    if (!message) {
        return null;
    }

    return <p className="text-xs text-destructive">{message}</p>;
}

function Section({ icon: Icon, title, description, children, compact = false }) {
    const heading = (
        <div>
            <p className="flex items-center gap-2 text-sm font-semibold">
                <Icon className="size-4 text-primary" />
                {title}
            </p>
            {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
        </div>
    );

    if (compact) {
        return (
            <section className="space-y-3">
                {heading}
                <div className="grid gap-4 sm:grid-cols-2">{children}</div>
            </section>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <Icon className="size-4 text-primary" />
                    {title}
                </CardTitle>
                <CardDescription>{description}</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">{children}</CardContent>
        </Card>
    );
}

export function MemberFields({
    form,
    statuses,
    documentTypes,
    compact = false,
    plans,
    today,
    showMembership = false,
    membershipOnly = false,
}) {
    const selectedPlan = showMembership ? plans?.find((plan) => plan.id === form.data.membership_plan_id) : null;
    const membership = showMembership && (
        <Section
            compact={compact}
            icon={CalendarClock}
            title="Primera membresía"
            description="Opcional. Puedes asignarla más tarde desde la ficha."
        >
            <div className="space-y-2">
                <Label htmlFor="membership_plan_id">Plan</Label>
                <Select
                    id="membership_plan_id"
                    value={form.data.membership_plan_id}
                    onChange={(event) => form.setData('membership_plan_id', event.target.value)}
                >
                    <option value="">Sin membresía inicial</option>
                    {(plans ?? []).map((plan) => (
                        <option key={plan.id} value={plan.id}>
                            {plan.name} - {formatCurrency(plan.price_cents)} / {plan.duration_days} días
                        </option>
                    ))}
                </Select>
                <Error message={form.errors.membership_plan_id} />
            </div>

            {selectedPlan && (
                <div className="space-y-2">
                    <Label htmlFor="starts_on">Fecha de inicio</Label>
                    <Input
                        id="starts_on"
                        type="date"
                        value={form.data.starts_on}
                        onChange={(event) => form.setData('starts_on', event.target.value)}
                    />
                    <Error message={form.errors.starts_on} />
                    <p className="text-xs text-muted-foreground">
                        {formatDate(form.data.starts_on)} - vence segun {selectedPlan.duration_days} días
                    </p>
                </div>
            )}

            {today && (
                <p className="text-xs text-muted-foreground sm:col-span-2">
                    Alta hoy: {formatDate(today)}. El plan asigna la fecha de inicio de la membresía.
                </p>
            )}
        </Section>
    );

    if (membershipOnly) {
        return <div className={compact ? 'space-y-6' : 'space-y-4'}>{membership}</div>;
    }

    return (
        <div className={compact ? 'space-y-6' : 'space-y-4'}>
            <Section
                compact={compact}
                icon={IdCard}
                title="Datos personales"
                description="Identificación y datos basicos del socio."
            >
                <div className="space-y-2">
                    <Label htmlFor="first_name">Nombre</Label>
                    <Input
                        id="first_name"
                        value={form.data.first_name}
                        onChange={(event) => form.setData('first_name', event.target.value)}
                        placeholder="Laura"
                    />
                    <Error message={form.errors.first_name} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="last_name">Apellidos</Label>
                    <Input
                        id="last_name"
                        value={form.data.last_name}
                        onChange={(event) => form.setData('last_name', event.target.value)}
                        placeholder="Sanchez"
                    />
                    <Error message={form.errors.last_name} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="document_type">Tipo de documento</Label>
                    <Select
                        id="document_type"
                        value={form.data.document_type}
                        onChange={(event) => form.setData('document_type', event.target.value)}
                    >
                        {documentTypes.map((type) => (
                            <option key={type.value} value={type.value}>
                                {type.label}
                            </option>
                        ))}
                    </Select>
                    <Error message={form.errors.document_type} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="document_number">Número de documento</Label>
                    <Input
                        id="document_number"
                        value={form.data.document_number}
                        onChange={(event) => form.setData('document_number', event.target.value)}
                        placeholder="12345678A"
                    />
                    <Error message={form.errors.document_number} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="birthdate">Fecha de nacimiento</Label>
                    <Input
                        id="birthdate"
                        type="date"
                        value={form.data.birthdate}
                        onChange={(event) => form.setData('birthdate', event.target.value)}
                    />
                    <Error message={form.errors.birthdate} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="gender">Genero</Label>
                    <Select
                        id="gender"
                        value={form.data.gender}
                        onChange={(event) => form.setData('gender', event.target.value)}
                    >
                        {genderOptions.map((option) => (
                            <option key={option.value} value={option.value}>
                                {option.label}
                            </option>
                        ))}
                    </Select>
                    <Error message={form.errors.gender} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="joined_at">Fecha de alta</Label>
                    <Input
                        id="joined_at"
                        type="date"
                        value={form.data.joined_at}
                        onChange={(event) => form.setData('joined_at', event.target.value)}
                    />
                    <Error message={form.errors.joined_at} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="status">Estado</Label>
                    <Select
                        id="status"
                        value={form.data.status}
                        onChange={(event) => form.setData('status', event.target.value)}
                    >
                        {statuses.map((status) => (
                            <option key={status.value} value={status.value}>
                                {status.label}
                            </option>
                        ))}
                    </Select>
                    <Error message={form.errors.status} />
                </div>
            </Section>

            <Section
                compact={compact}
                icon={Phone}
                title="Contacto y emergencia"
                description="Datos para avisos y contacto de emergencia."
            >
                <div className="space-y-2">
                    <Label htmlFor="email">Correo</Label>
                    <Input
                        id="email"
                        type="email"
                        value={form.data.email}
                        onChange={(event) => form.setData('email', event.target.value)}
                        placeholder="socio@gimnasio.test"
                    />
                    <Error message={form.errors.email} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="phone">Teléfono</Label>
                    <Input
                        id="phone"
                        value={form.data.phone}
                        onChange={(event) => form.setData('phone', event.target.value)}
                        placeholder="600 000 000"
                    />
                    <Error message={form.errors.phone} />
                </div>

                <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="address">Dirección</Label>
                    <Input
                        id="address"
                        value={form.data.address}
                        onChange={(event) => form.setData('address', event.target.value)}
                        placeholder="Calle, número, ciudad"
                    />
                    <Error message={form.errors.address} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="emergency_contact_name">Contacto de emergencia</Label>
                    <Input
                        id="emergency_contact_name"
                        value={form.data.emergency_contact_name}
                        onChange={(event) => form.setData('emergency_contact_name', event.target.value)}
                        placeholder="Nombre y parentesco"
                    />
                    <Error message={form.errors.emergency_contact_name} />
                </div>

                <div className="space-y-2">
                    <Label htmlFor="emergency_contact_phone">Teléfono de emergencia</Label>
                    <Input
                        id="emergency_contact_phone"
                        value={form.data.emergency_contact_phone}
                        onChange={(event) => form.setData('emergency_contact_phone', event.target.value)}
                        placeholder="600 000 000"
                    />
                    <Error message={form.errors.emergency_contact_phone} />
                </div>
            </Section>

            <Section
                compact={compact}
                icon={StickyNote}
                title="Notas internas"
                description="Información visible solo para el equipo del gimnasio."
            >
                <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="notes">Notas</Label>
                    <Textarea
                        id="notes"
                        value={form.data.notes}
                        onChange={(event) => form.setData('notes', event.target.value)}
                        placeholder="Lesiones, preferencias o avisos relevantes"
                    />
                    <Error message={form.errors.notes} />
                </div>
            </Section>

            {membership}
        </div>
    );
}
