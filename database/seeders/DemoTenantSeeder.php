<?php

namespace Database\Seeders;

use App\Enums\AccessDirection;
use App\Enums\AccessMethod;
use App\Enums\AnnouncementAudience;
use App\Enums\AnnouncementStatus;
use App\Enums\BookingStatus;
use App\Enums\CashSessionStatus;
use App\Enums\ChecklistFrequency;
use App\Enums\ChecklistRunStatus;
use App\Enums\ClassSessionStatus;
use App\Enums\IncidentPriority;
use App\Enums\IncidentStatus;
use App\Enums\InventoryMovementType;
use App\Enums\InvoiceStatus;
use App\Models\AccessLog;
use App\Models\Announcement;
use App\Models\CashSession;
use App\Models\ChecklistRun;
use App\Models\ChecklistRunItem;
use App\Models\ChecklistTemplate;
use App\Models\ChecklistTemplateItem;
use App\Models\ClassBooking;
use App\Models\ClassSession;
use App\Models\GymClass;
use App\Models\Incident;
use App\Models\InventoryItem;
use App\Models\InventoryMovement;
use App\Models\Member;
use App\Models\Membership;
use App\Models\MembershipPlan;
use App\Models\Payment;
use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use App\Support\InvoiceIssuer;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

class DemoTenantSeeder extends Seeder
{
    public function run(): void
    {
        $plan = Plan::where('slug', 'enterprise')->firstOrFail();

        $tenant = Tenant::updateOrCreate(['slug' => 'demo'], [
            'plan_id' => $plan->id,
            'name' => 'Gimnasio Demo',
            'domain' => 'demo.localhost',
            'status' => 'active',
            'modules' => $plan->modules,
        ]);

        $staff = [
            ['email' => 'admin@demo.test', 'name' => 'Administrador Demo', 'role' => 'admin'],
            ['email' => 'gerente@demo.test', 'name' => 'Gerente Demo', 'role' => 'manager'],
            ['email' => 'recepcion@demo.test', 'name' => 'Recepcion Demo', 'role' => 'reception'],
            ['email' => 'entrenador@demo.test', 'name' => 'Entrenador Demo', 'role' => 'trainer'],
        ];

        foreach ($staff as $member) {
            User::updateOrCreate(['email' => $member['email']], [
                'tenant_id' => $tenant->id,
                'name' => $member['name'],
                'password' => 'password',
                'role' => $member['role'],
            ]);
        }

        $plans = [
            ['name' => 'Mensual', 'description' => 'Acceso completo durante 30 dias.', 'price_cents' => 4500, 'duration_days' => 30],
            ['name' => 'Trimestral', 'description' => 'Tres meses con descuento.', 'price_cents' => 12000, 'duration_days' => 90],
            ['name' => 'Anual', 'description' => 'Doce meses al mejor precio.', 'price_cents' => 42000, 'duration_days' => 365],
        ];

        $planModels = [];

        foreach ($plans as $data) {
            $planModels[$data['name']] = MembershipPlan::updateOrCreate(
                ['tenant_id' => $tenant->id, 'name' => $data['name']],
                [...$data, 'is_active' => true],
            );
        }

        $members = [
            ['first_name' => 'Laura', 'last_name' => 'Sanchez', 'document_number' => '12345678A', 'email' => 'laura@demo.test', 'phone' => '600111222', 'gender' => 'female', 'status' => 'active', 'days_ago' => 10, 'plan' => 'Mensual'],
            ['first_name' => 'Carlos', 'last_name' => 'Ruiz', 'document_number' => '23456789B', 'email' => 'carlos@demo.test', 'phone' => '600333444', 'gender' => 'male', 'status' => 'active', 'days_ago' => 40, 'plan' => 'Trimestral'],
            ['first_name' => 'Marta', 'last_name' => 'Lopez', 'document_number' => '34567890C', 'email' => 'marta@demo.test', 'phone' => '600555666', 'gender' => 'female', 'status' => 'active', 'days_ago' => 5, 'plan' => 'Mensual'],
            ['first_name' => 'Javier', 'last_name' => 'Moreno', 'document_number' => '45678901D', 'email' => 'javier@demo.test', 'phone' => '600777888', 'gender' => 'male', 'status' => 'active', 'days_ago' => 100, 'plan' => 'Anual'],
            ['first_name' => 'Elena', 'last_name' => 'Torres', 'document_number' => '56789012E', 'email' => 'elena@demo.test', 'phone' => '600999000', 'gender' => 'female', 'status' => 'inactive', 'days_ago' => 35, 'plan' => 'Mensual'],
            ['first_name' => 'Pablo', 'last_name' => 'Gil', 'document_number' => '67890123F', 'email' => 'pablo@demo.test', 'phone' => '600121212', 'gender' => 'male', 'status' => 'inactive', 'days_ago' => 2, 'plan' => null],
        ];

        foreach ($members as $data) {
            $joinedAt = Carbon::today()->subDays($data['days_ago']);
            $planName = $data['plan'];
            unset($data['days_ago'], $data['plan']);

            $member = Member::updateOrCreate(
                ['tenant_id' => $tenant->id, 'document_number' => $data['document_number']],
                [
                    ...$data,
                    'document_type' => 'dni',
                    'birthdate' => $joinedAt->copy()->subYears(30)->toDateString(),
                    'joined_at' => $joinedAt->toDateString(),
                ],
            );

            if ($planName === null) {
                continue;
            }

            $membershipPlan = $planModels[$planName];
            $startsOn = $joinedAt->copy();
            $endsOn = $startsOn->copy()->addDays($membershipPlan->duration_days - 1);

            $membership = Membership::firstOrCreate(
                [
                    'tenant_id' => $tenant->id,
                    'member_id' => $member->id,
                    'starts_on' => $startsOn->toDateString(),
                ],
                [
                    'membership_plan_id' => $membershipPlan->id,
                    'ends_on' => $endsOn->toDateString(),
                    'status' => $endsOn->isBefore(Carbon::today()) ? 'expired' : 'active',
                    'price_cents' => $membershipPlan->price_cents,
                ],
            );

            $invoice = InvoiceIssuer::forMembership($membership);
            $paid = in_array($member->document_number, ['23456789B', '45678901D'], true);

            if ($paid) {
                $paidAt = $startsOn->copy()->addDay()->setTime(10, 0);

                $invoice->update([
                    'status' => InvoiceStatus::Paid->value,
                    'paid_at' => $paidAt,
                ]);

                Payment::firstOrCreate(
                    ['tenant_id' => $tenant->id, 'invoice_id' => $invoice->id],
                    [
                        'member_id' => $member->id,
                        'amount_cents' => $invoice->amount_cents,
                        'method' => 'card',
                        'reference' => 'DEMO-'.$invoice->number,
                        'paid_at' => $paidAt,
                    ],
                );
            }
        }

        $admin = User::where('email', 'admin@demo.test')->first();
        $trainer = User::where('email', 'entrenador@demo.test')->first();

        $classes = [
            ['name' => 'Spinning', 'description' => 'Ciclismo indoor con musica y alta intensidad.', 'duration_minutes' => 45, 'capacity' => 20],
            ['name' => 'Yoga', 'description' => 'Movilidad, respiracion y relajacion guiada.', 'duration_minutes' => 60, 'capacity' => 18],
            ['name' => 'Cross Training', 'description' => 'Fuerza funcional y acondicionamiento metabolico.', 'duration_minutes' => 60, 'capacity' => 16],
            ['name' => 'Pilates', 'description' => 'Control postural y trabajo de core.', 'duration_minutes' => 50, 'capacity' => 14],
        ];

        $gymClasses = [];

        foreach ($classes as $data) {
            $gymClasses[$data['name']] = GymClass::updateOrCreate(
                ['tenant_id' => $tenant->id, 'name' => $data['name']],
                [...$data, 'is_active' => true],
            );
        }

        $sessionData = [
            ['key' => 'spinning-today', 'class' => 'Spinning', 'day' => 0, 'time' => '08:00', 'room' => 'Sala 1', 'capacity' => 20],
            ['key' => 'yoga-today', 'class' => 'Yoga', 'day' => 0, 'time' => '10:00', 'room' => 'Sala 2', 'capacity' => 18],
            ['key' => 'cross-today', 'class' => 'Cross Training', 'day' => 0, 'time' => '18:00', 'room' => 'Sala 3', 'capacity' => 16],
            ['key' => 'pilates-today', 'class' => 'Pilates', 'day' => 0, 'time' => '19:30', 'room' => 'Sala 2', 'capacity' => 14],
            ['key' => 'spinning-tomorrow', 'class' => 'Spinning', 'day' => 1, 'time' => '08:00', 'room' => 'Sala 1', 'capacity' => 20],
            ['key' => 'yoga-tomorrow', 'class' => 'Yoga', 'day' => 1, 'time' => '10:00', 'room' => 'Sala 2', 'capacity' => 18],
            ['key' => 'cross-tomorrow', 'class' => 'Cross Training', 'day' => 1, 'time' => '18:00', 'room' => 'Sala 3', 'capacity' => 16],
            ['key' => 'cross-yesterday', 'class' => 'Cross Training', 'day' => -1, 'time' => '18:00', 'room' => 'Sala 3', 'capacity' => 16, 'status' => ClassSessionStatus::Completed->value],
        ];

        $sessions = [];

        foreach ($sessionData as $data) {
            $gymClass = $gymClasses[$data['class']];
            $startsAt = Carbon::today()->addDays($data['day'])->setTimeFromTimeString($data['time']);

            $sessions[$data['key']] = ClassSession::updateOrCreate(
                [
                    'tenant_id' => $tenant->id,
                    'gym_class_id' => $gymClass->id,
                    'starts_at' => $startsAt->toDateTimeString(),
                ],
                [
                    'trainer_id' => $trainer?->id,
                    'room' => $data['room'],
                    'ends_at' => $startsAt->copy()->addMinutes($gymClass->duration_minutes)->toDateTimeString(),
                    'capacity' => $data['capacity'],
                    'status' => $data['status'] ?? ClassSessionStatus::Scheduled->value,
                ],
            );
        }

        $bookingData = [
            ['session' => 'spinning-today', 'document' => '12345678A', 'status' => BookingStatus::Booked->value],
            ['session' => 'spinning-today', 'document' => '23456789B', 'status' => BookingStatus::Attended->value],
            ['session' => 'spinning-today', 'document' => '34567890C', 'status' => BookingStatus::Booked->value],
            ['session' => 'yoga-today', 'document' => '12345678A', 'status' => BookingStatus::Booked->value],
            ['session' => 'yoga-today', 'document' => '34567890C', 'status' => BookingStatus::Attended->value],
            ['session' => 'yoga-today', 'document' => '45678901D', 'status' => BookingStatus::Booked->value],
            ['session' => 'cross-today', 'document' => '23456789B', 'status' => BookingStatus::Booked->value],
            ['session' => 'cross-today', 'document' => '45678901D', 'status' => BookingStatus::Booked->value],
            ['session' => 'pilates-today', 'document' => '34567890C', 'status' => BookingStatus::Booked->value],
            ['session' => 'spinning-tomorrow', 'document' => '12345678A', 'status' => BookingStatus::Booked->value],
            ['session' => 'yoga-tomorrow', 'document' => '45678901D', 'status' => BookingStatus::Booked->value],
            ['session' => 'cross-tomorrow', 'document' => '23456789B', 'status' => BookingStatus::Booked->value],
            ['session' => 'cross-yesterday', 'document' => '12345678A', 'status' => BookingStatus::Attended->value],
            ['session' => 'cross-yesterday', 'document' => '23456789B', 'status' => BookingStatus::NoShow->value],
            ['session' => 'cross-yesterday', 'document' => '34567890C', 'status' => BookingStatus::Attended->value],
        ];

        foreach ($bookingData as $data) {
            $session = $sessions[$data['session']] ?? null;
            $member = Member::where('document_number', $data['document'])->first();

            if (! $session || ! $member) {
                continue;
            }

            ClassBooking::updateOrCreate(
                [
                    'tenant_id' => $tenant->id,
                    'class_session_id' => $session->id,
                    'member_id' => $member->id,
                ],
                [
                    'booked_by' => $admin?->id,
                    'status' => $data['status'],
                    'booked_at' => $session->starts_at->copy()->subDay(),
                    'cancelled_at' => null,
                ],
            );
        }

        $accessData = [
            ['document' => '12345678A', 'direction' => AccessDirection::In->value, 'method' => AccessMethod::Card->value, 'granted' => true, 'reason' => null, 'time' => '07:45', 'day' => 0, 'session' => 'spinning-today'],
            ['document' => '34567890C', 'direction' => AccessDirection::In->value, 'method' => AccessMethod::Qr->value, 'granted' => true, 'reason' => null, 'time' => '09:35', 'day' => 0, 'session' => 'yoga-today'],
            ['document' => '23456789B', 'direction' => AccessDirection::In->value, 'method' => AccessMethod::Card->value, 'granted' => true, 'reason' => null, 'time' => '17:40', 'day' => 0, 'session' => 'cross-today'],
            ['document' => '56789012E', 'direction' => AccessDirection::In->value, 'method' => AccessMethod::Manual->value, 'granted' => false, 'reason' => 'Socio inactivo', 'time' => '18:10', 'day' => 0, 'session' => null],
            ['document' => '67890123F', 'direction' => AccessDirection::In->value, 'method' => AccessMethod::Manual->value, 'granted' => false, 'reason' => 'Sin membresia vigente', 'time' => '18:20', 'day' => 0, 'session' => null],
            ['document' => '12345678A', 'direction' => AccessDirection::Out->value, 'method' => AccessMethod::Card->value, 'granted' => true, 'reason' => null, 'time' => '19:05', 'day' => 0, 'session' => null],
            ['document' => '45678901D', 'direction' => AccessDirection::In->value, 'method' => AccessMethod::Card->value, 'granted' => true, 'reason' => null, 'time' => '18:05', 'day' => -1, 'session' => 'cross-yesterday'],
        ];

        foreach ($accessData as $data) {
            $member = Member::where('document_number', $data['document'])->first();

            if (! $member) {
                continue;
            }

            $checkedInAt = Carbon::today()->addDays($data['day'])->setTimeFromTimeString($data['time']);

            AccessLog::firstOrCreate(
                [
                    'tenant_id' => $tenant->id,
                    'member_id' => $member->id,
                    'checked_in_at' => $checkedInAt->toDateTimeString(),
                ],
                [
                    'class_session_id' => $data['session'] ? $sessions[$data['session']]?->id : null,
                    'registered_by' => $admin?->id,
                    'direction' => $data['direction'],
                    'method' => $data['method'],
                    'granted' => $data['granted'],
                    'reason' => $data['reason'],
                ],
            );
        }

        CashSession::firstOrCreate(
            ['tenant_id' => $tenant->id, 'status' => CashSessionStatus::Open->value],
            [
                'opened_at' => Carbon::now()->setTime(8, 0),
                'opening_cents' => 10000,
                'notes' => 'Caja de demostracion',
                'opened_by' => $admin?->id,
            ],
        );

        $incidents = [
            [
                'title' => 'Cinta de correr detenida',
                'description' => 'La cinta 3 se detiene a los pocos minutos de uso y muestra error de motor.',
                'location' => 'Sala de cardio',
                'priority' => IncidentPriority::Critical->value,
                'status' => IncidentStatus::Open->value,
                'assigned_to' => $trainer?->id,
            ],
            [
                'title' => 'Fuga de agua en vestuario',
                'description' => 'Se detecta humedad junto a las duchas del vestuario masculino.',
                'location' => 'Vestuario masculino',
                'priority' => IncidentPriority::High->value,
                'status' => IncidentStatus::InProgress->value,
                'assigned_to' => $admin?->id,
            ],
            [
                'title' => 'Bombilla fundida en sala 2',
                'description' => 'Una de las luminarias de la sala 2 no enciende.',
                'location' => 'Sala 2',
                'priority' => IncidentPriority::Low->value,
                'status' => IncidentStatus::Resolved->value,
                'assigned_to' => $admin?->id,
                'resolution' => 'Se sustituyo la luminaria y se verifico el circuito.',
                'resolved_at' => Carbon::today()->setTime(11, 30),
            ],
        ];

        foreach ($incidents as $data) {
            Incident::updateOrCreate(
                ['tenant_id' => $tenant->id, 'title' => $data['title']],
                [
                    ...$data,
                    'reported_by' => $admin?->id,
                ],
            );
        }

        $inventory = [
            ['name' => 'Toallas', 'sku' => 'TOW-001', 'category' => 'Limpieza', 'unit' => 'unidad', 'stock' => 42, 'min_stock' => 20, 'unit_cost_cents' => 800, 'supplier' => 'Textiles Norte'],
            ['name' => 'Botellas de agua', 'sku' => 'WAT-500', 'category' => 'Bar', 'unit' => 'botella', 'stock' => 18, 'min_stock' => 24, 'unit_cost_cents' => 60, 'supplier' => 'Aguas del Valle'],
            ['name' => 'Balones de pilates', 'sku' => 'PIL-BAL', 'category' => 'Material', 'unit' => 'unidad', 'stock' => 6, 'min_stock' => 5, 'unit_cost_cents' => 1200, 'supplier' => 'FitSupply'],
            ['name' => 'Producto de limpieza', 'sku' => 'CLN-001', 'category' => 'Limpieza', 'unit' => 'litro', 'stock' => 3, 'min_stock' => 6, 'unit_cost_cents' => 450, 'supplier' => 'CleanPro'],
        ];

        $inventoryItems = [];

        foreach ($inventory as $data) {
            $inventoryItems[$data['name']] = InventoryItem::updateOrCreate(
                ['tenant_id' => $tenant->id, 'name' => $data['name']],
                [...$data, 'is_active' => true],
            );
        }

        $movements = [
            ['item' => 'Toallas', 'type' => InventoryMovementType::Purchase->value, 'quantity' => 20, 'unit_cost_cents' => 800, 'total_cents' => 16000, 'supplier' => 'Textiles Norte', 'reference' => 'OC-1001', 'days_ago' => 2],
            ['item' => 'Toallas', 'type' => InventoryMovementType::Consumption->value, 'quantity' => -2, 'unit_cost_cents' => 0, 'total_cents' => 0, 'supplier' => null, 'reference' => null, 'days_ago' => 0],
            ['item' => 'Botellas de agua', 'type' => InventoryMovementType::Consumption->value, 'quantity' => -6, 'unit_cost_cents' => 0, 'total_cents' => 0, 'supplier' => null, 'reference' => 'Venta bar', 'days_ago' => 0],
            ['item' => 'Balones de pilates', 'type' => InventoryMovementType::Purchase->value, 'quantity' => 4, 'unit_cost_cents' => 1200, 'total_cents' => 4800, 'supplier' => 'FitSupply', 'reference' => 'OC-1002', 'days_ago' => 5],
            ['item' => 'Producto de limpieza', 'type' => InventoryMovementType::Consumption->value, 'quantity' => -3, 'unit_cost_cents' => 0, 'total_cents' => 0, 'supplier' => null, 'reference' => 'Rutina diaria', 'days_ago' => 1],
        ];

        foreach ($movements as $data) {
            $item = $inventoryItems[$data['item']];

            InventoryMovement::firstOrCreate(
                [
                    'tenant_id' => $tenant->id,
                    'inventory_item_id' => $item->id,
                    'reference' => $data['reference'],
                    'type' => $data['type'],
                ],
                [
                    'user_id' => $admin?->id,
                    'quantity' => $data['quantity'],
                    'unit_cost_cents' => $data['unit_cost_cents'],
                    'total_cents' => $data['total_cents'],
                    'supplier' => $data['supplier'],
                    'occurred_at' => Carbon::today()->subDays($data['days_ago'])->setTime(9, 0),
                ],
            );
        }

        $checklists = [
            [
                'name' => 'Apertura del gimnasio',
                'description' => 'Rutina diaria antes de abrir al publico.',
                'frequency' => ChecklistFrequency::Daily->value,
                'items' => ['Encender luces y climatizacion', 'Revisar equipos de cardio', 'Comprobar limpieza de vestuarios', 'Reponer toallas y agua', 'Abrir caja'],
            ],
            [
                'name' => 'Cierre del gimnasio',
                'description' => 'Rutina diaria al finalizar la jornada.',
                'frequency' => ChecklistFrequency::Daily->value,
                'items' => ['Apagar equipos y luces', 'Cerrar caja', 'Revisar puertas y alarmas', 'Registrar incidencias pendientes'],
            ],
            [
                'name' => 'Mantenimiento semanal',
                'description' => 'Revision semanal de instalaciones.',
                'frequency' => ChecklistFrequency::Weekly->value,
                'items' => ['Lubricar maquinas de fuerza', 'Revisar cintas y bicicletas', 'Comprobar botiquin'],
            ],
        ];

        $checklistTemplates = [];

        foreach ($checklists as $data) {
            $template = ChecklistTemplate::updateOrCreate(
                ['tenant_id' => $tenant->id, 'name' => $data['name']],
                [
                    'description' => $data['description'],
                    'frequency' => $data['frequency'],
                    'is_active' => true,
                ],
            );

            $template->items()->delete();

            foreach (array_values($data['items']) as $position => $label) {
                ChecklistTemplateItem::create([
                    'tenant_id' => $tenant->id,
                    'checklist_template_id' => $template->id,
                    'label' => $label,
                    'position' => $position,
                ]);
            }

            $checklistTemplates[$data['name']] = $template;
        }

        ChecklistRun::query()
            ->where('tenant_id', $tenant->id)
            ->whereDate('started_at', Carbon::today()->toDateString())
            ->delete();

        $opening = $checklistTemplates['Apertura del gimnasio'];
        $openingRun = ChecklistRun::create([
            'tenant_id' => $tenant->id,
            'checklist_template_id' => $opening->id,
            'completed_by' => $admin?->id,
            'status' => ChecklistRunStatus::Completed->value,
            'started_at' => Carbon::today()->setTime(7, 30),
            'completed_at' => Carbon::today()->setTime(7, 55),
        ]);

        foreach ($opening->items as $item) {
            ChecklistRunItem::create([
                'tenant_id' => $tenant->id,
                'checklist_run_id' => $openingRun->id,
                'label' => $item->label,
                'is_done' => true,
                'position' => $item->position,
            ]);
        }

        $closing = $checklistTemplates['Cierre del gimnasio'];
        $closingRun = ChecklistRun::create([
            'tenant_id' => $tenant->id,
            'checklist_template_id' => $closing->id,
            'status' => ChecklistRunStatus::Pending->value,
            'started_at' => Carbon::today()->setTime(20, 0),
        ]);

        foreach ($closing->items as $position => $item) {
            ChecklistRunItem::create([
                'tenant_id' => $tenant->id,
                'checklist_run_id' => $closingRun->id,
                'label' => $item->label,
                'is_done' => $position === 0,
                'position' => $item->position,
            ]);
        }

        $announcements = [
            [
                'title' => 'Nueva tarifa de invitaciones',
                'body' => 'A partir del proximo mes las invitaciones de un dia tendran un coste de 8 soles, descontable en la cuota si el invitado se inscribe.',
                'audience' => AnnouncementAudience::All->value,
                'status' => AnnouncementStatus::Published->value,
                'pinned' => true,
                'published_at' => Carbon::today()->subDay()->setTime(9, 0),
            ],
            [
                'title' => 'Mantenimiento de la sala de cardio',
                'body' => 'El miercoles de 14:00 a 16:00 se revisaran las cintas de correr. La sala permanecera cerrada durante ese tramo.',
                'audience' => AnnouncementAudience::Members->value,
                'status' => AnnouncementStatus::Published->value,
                'pinned' => false,
                'published_at' => Carbon::today()->setTime(8, 30),
            ],
            [
                'title' => 'Protocolo de apertura actualizado',
                'body' => 'El equipo de recepcion debe revisar la nueva checklist de apertura antes del lunes.',
                'audience' => AnnouncementAudience::Staff->value,
                'status' => AnnouncementStatus::Draft->value,
                'pinned' => false,
                'published_at' => null,
            ],
        ];

        foreach ($announcements as $data) {
            Announcement::updateOrCreate(
                ['tenant_id' => $tenant->id, 'title' => $data['title']],
                [
                    ...$data,
                    'author_id' => $admin?->id,
                ],
            );
        }
    }
}
