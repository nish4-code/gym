import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

export function PlanFields({ form, bare = false }) {
    if (bare) {
        return (
            <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="name">Nombre</Label>
                    <Input
                        id="name"
                        value={form.data.name}
                        onChange={(event) => form.setData('name', event.target.value)}
                        placeholder="Mensual"
                    />
                    {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                </div>
                <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="description">Descripción</Label>
                    <Textarea
                        id="description"
                        value={form.data.description}
                        onChange={(event) => form.setData('description', event.target.value)}
                        placeholder="Acceso completo durante 30 días"
                    />
                    {form.errors.description && (
                        <p className="text-xs text-destructive">{form.errors.description}</p>
                    )}
                </div>
                <div className="space-y-2">
                    <Label htmlFor="price">Precio (S/)</Label>
                    <Input
                        id="price"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.data.price}
                        onChange={(event) => form.setData('price', event.target.value)}
                        placeholder="45.00"
                    />
                    {form.errors.price_cents && <p className="text-xs text-destructive">{form.errors.price_cents}</p>}
                </div>
                <div className="space-y-2">
                    <Label htmlFor="duration_days">Duración (días)</Label>
                    <Input
                        id="duration_days"
                        type="number"
                        min="1"
                        max="3650"
                        value={form.data.duration_days}
                        onChange={(event) => form.setData('duration_days', event.target.value)}
                        placeholder="30"
                    />
                    {form.errors.duration_days && (
                        <p className="text-xs text-destructive">{form.errors.duration_days}</p>
                    )}
                </div>
                <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="included_members">Personas incluidas (1 = individual, 2 = promo 2x1)</Label>
                    <Input
                        id="included_members"
                        type="number"
                        min="1"
                        max="10"
                        value={form.data.included_members ?? '1'}
                        onChange={(event) => form.setData('included_members', event.target.value)}
                        placeholder="1"
                    />
                    {form.errors.included_members && (
                        <p className="text-xs text-destructive">{form.errors.included_members}</p>
                    )}
                </div>
                <label className="flex items-center gap-3 rounded-lg border p-3 sm:col-span-2">
                    <input
                        type="checkbox"
                        checked={form.data.is_active}
                        onChange={(event) => form.setData('is_active', event.target.checked)}
                        className="size-4 accent-primary"
                    />
                    <span>
                        <span className="block text-sm font-medium">Plan activo</span>
                        <span className="block text-xs text-muted-foreground">
                            Solo los planes activos se pueden asignar a nuevos socios.
                        </span>
                    </span>
                </label>
            </div>
        );
    }

    return (
        <Card>
            <CardHeader>
                <CardTitle>Datos del plan</CardTitle>
                <CardDescription>Define el precio y la duración que tendra cada membresía.</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="name">Nombre</Label>
                    <Input
                        id="name"
                        value={form.data.name}
                        onChange={(event) => form.setData('name', event.target.value)}
                        placeholder="Mensual"
                    />
                    {form.errors.name && <p className="text-xs text-destructive">{form.errors.name}</p>}
                </div>

                <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="description">Descripción</Label>
                    <Textarea
                        id="description"
                        value={form.data.description}
                        onChange={(event) => form.setData('description', event.target.value)}
                        placeholder="Acceso completo durante 30 días"
                    />
                    {form.errors.description && <p className="text-xs text-destructive">{form.errors.description}</p>}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="price">Precio (S/)</Label>
                    <Input
                        id="price"
                        type="number"
                        min="0"
                        step="0.01"
                        value={form.data.price}
                        onChange={(event) => form.setData('price', event.target.value)}
                        placeholder="45.00"
                    />
                    {form.errors.price_cents && <p className="text-xs text-destructive">{form.errors.price_cents}</p>}
                </div>

                <div className="space-y-2">
                    <Label htmlFor="duration_days">Duración (días)</Label>
                    <Input
                        id="duration_days"
                        type="number"
                        min="1"
                        max="3650"
                        value={form.data.duration_days}
                        onChange={(event) => form.setData('duration_days', event.target.value)}
                        placeholder="30"
                    />
                    {form.errors.duration_days && (
                        <p className="text-xs text-destructive">{form.errors.duration_days}</p>
                    )}
                </div>
                <div className="space-y-2 sm:col-span-2">
                    <Label htmlFor="included_members">Personas incluidas (1 = individual, 2 = promo 2x1)</Label>
                    <Input
                        id="included_members"
                        type="number"
                        min="1"
                        max="10"
                        value={form.data.included_members ?? '1'}
                        onChange={(event) => form.setData('included_members', event.target.value)}
                        placeholder="1"
                    />
                    {form.errors.included_members && (
                        <p className="text-xs text-destructive">{form.errors.included_members}</p>
                    )}
                </div>

                <label className="flex items-center gap-3 rounded-lg border p-3 sm:col-span-2">
                    <input
                        type="checkbox"
                        checked={form.data.is_active}
                        onChange={(event) => form.setData('is_active', event.target.checked)}
                        className="size-4 accent-primary"
                    />
                    <span>
                        <span className="block text-sm font-medium">Plan activo</span>
                        <span className="block text-xs text-muted-foreground">
                            Solo los planes activos se pueden asignar a nuevos socios.
                        </span>
                    </span>
                </label>
            </CardContent>
        </Card>
    );
}
