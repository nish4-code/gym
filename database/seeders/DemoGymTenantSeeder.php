<?php

namespace Database\Seeders;

use App\Enums\AccessDirection;
use App\Enums\AccessMethod;
use App\Enums\AnnouncementAudience;
use App\Enums\AnnouncementStatus;
use App\Enums\BookingStatus;
use App\Enums\CashMovementType;
use App\Enums\CashSessionStatus;
use App\Enums\ChecklistFrequency;
use App\Enums\ChecklistRunStatus;
use App\Enums\ClassSessionStatus;
use App\Enums\IncidentPriority;
use App\Enums\IncidentStatus;
use App\Enums\InventoryMovementType;
use App\Enums\InvoiceStatus;
use App\Enums\PaymentMethod;
use App\Models\AccessLog;
use App\Models\Announcement;
use App\Models\AnnouncementRead;
use App\Models\AuditLog;
use App\Models\CashMovement;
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
use App\Models\PosSale;
use App\Models\PosSaleItem;
use App\Models\Tenant;
use App\Models\User;
use App\Support\InvoiceIssuer;
use App\Support\TenantContext;
use Illuminate\Database\Seeder;
use Illuminate\Support\Carbon;

class DemoGymTenantSeeder extends Seeder
{
    public function run(): void
    {
        $plan = Plan::where('slug', 'enterprise')->firstOrFail();

        $tenant = Tenant::updateOrCreate(['slug' => 'demo-gym'], [
            'plan_id' => $plan->id,
            'name' => 'Demo Gym',
            'domain' => null,
            'status' => 'active',
            'modules' => $plan->modules,
        ]);

        TenantContext::set($tenant);

        try {
            $admin = User::updateOrCreate(['email' => 'comarraymeh@gmail.com'], [
                'tenant_id' => $tenant->id,
                'name' => 'Administrador Demo Gym',
                'password' => '3m5c2998',
                'role' => 'admin',
            ]);

            $membershipPlans = $this->seedMembershipPlans($tenant);
            $members = $this->seedMembersAndBilling($tenant, $admin, $membershipPlans);
            $sessions = $this->seedClassesAndBookings($tenant, $admin, $members);
            $this->seedAccessLogs($tenant, $admin, $members, $sessions);
            $openCash = $this->seedCashSessions($tenant, $admin);
            $this->seedIncidents($tenant, $admin);
            $inventoryItems = $this->seedInventoryAndMovements($tenant, $admin);
            $this->seedPosSales($tenant, $admin, $openCash, $members, $inventoryItems);
            $this->seedChecklists($tenant, $admin);
            $this->seedAnnouncements($tenant, $admin, $members);
            $this->seedAuditLogs($tenant, $admin);
        } finally {
            TenantContext::set(null);
        }
    }

    private function seedMembershipPlans(Tenant $tenant): array
    {
        $plansData = [
            ['name' => 'Mensual Full', 'description' => 'Acceso ilimitado a sala de pesas, cardio y clases grupales por 30 días.', 'price_cents' => 9900, 'duration_days' => 30, 'included_members' => 1],
            ['name' => 'Trimestral', 'description' => 'Tres meses de entrenamiento completo con ahorro preferencial.', 'price_cents' => 25900, 'duration_days' => 90, 'included_members' => 1],
            ['name' => 'Semestral', 'description' => 'Seis meses con evaluación física inicial incluida.', 'price_cents' => 46900, 'duration_days' => 180, 'included_members' => 1],
            ['name' => 'Anual VIP', 'description' => 'Doce meses de acceso total, congelamiento y prioridad en clases.', 'price_cents' => 84000, 'duration_days' => 365, 'included_members' => 1],
            ['name' => 'Promoción 2x1 Mensual', 'description' => 'Dos personas entrenan 30 días pagando un único recibo.', 'price_cents' => 16000, 'duration_days' => 30, 'included_members' => 2],
        ];

        $result = [];

        foreach ($plansData as $data) {
            $result[$data['name']] = MembershipPlan::updateOrCreate(
                ['tenant_id' => $tenant->id, 'name' => $data['name']],
                [...$data, 'is_active' => true],
            );
        }

        return $result;
    }

    private function seedMembersAndBilling(Tenant $tenant, User $admin, array $plans): array
    {
        $membersData = [
            ['first_name' => 'Valeria', 'last_name' => 'Quispe Morales', 'document_number' => '70123456', 'email' => 'valeria.quispe@demo.pe', 'phone' => '987654321', 'gender' => 'female', 'status' => 'active', 'days_ago' => 8, 'plan' => 'Mensual Full', 'pay' => 'paid', 'method' => PaymentMethod::Yape->value],
            ['first_name' => 'Diego', 'last_name' => 'Mendoza Paredes', 'document_number' => '70234567', 'email' => 'diego.mendoza@demo.pe', 'phone' => '986543210', 'gender' => 'male', 'status' => 'active', 'days_ago' => 27, 'plan' => 'Mensual Full', 'pay' => 'paid', 'method' => PaymentMethod::Cash->value],
            ['first_name' => 'Camila', 'last_name' => 'Rojas Delgado', 'document_number' => '70345678', 'email' => 'camila.rojas@demo.pe', 'phone' => '985432109', 'gender' => 'female', 'status' => 'active', 'days_ago' => 15, 'plan' => 'Trimestral', 'pay' => 'paid', 'method' => PaymentMethod::Card->value],
            ['first_name' => 'Mateo', 'last_name' => 'Vargas Salinas', 'document_number' => '70456789', 'email' => 'mateo.vargas@demo.pe', 'phone' => '984321098', 'gender' => 'male', 'status' => 'active', 'days_ago' => 2, 'plan' => 'Semestral', 'pay' => 'paid', 'method' => PaymentMethod::Transfer->value],
            ['first_name' => 'Lucía', 'last_name' => 'Fernández Chávez', 'document_number' => '70567890', 'email' => 'lucia.fernandez@demo.pe', 'phone' => '983210987', 'gender' => 'female', 'status' => 'active', 'days_ago' => 45, 'plan' => 'Anual VIP', 'pay' => 'paid', 'method' => PaymentMethod::Card->value],
            ['first_name' => 'Sebastián', 'last_name' => 'Torres Huamán', 'document_number' => '70678901', 'email' => 'sebastian.torres@demo.pe', 'phone' => '982109876', 'gender' => 'male', 'status' => 'active', 'days_ago' => 26, 'plan' => 'Mensual Full', 'pay' => 'paid', 'method' => PaymentMethod::Plin->value],
            ['first_name' => 'Sofía', 'last_name' => 'Castillo Núñez', 'document_number' => '70789012', 'email' => 'sofia.castillo@demo.pe', 'phone' => '981098765', 'gender' => 'female', 'status' => 'active', 'days_ago' => 1, 'plan' => 'Mensual Full', 'pay' => 'partial', 'method' => PaymentMethod::Yape->value],
            ['first_name' => 'Andrés', 'last_name' => 'Gutiérrez Peña', 'document_number' => '70890123', 'email' => 'andres.gutierrez@demo.pe', 'phone' => '980987654', 'gender' => 'male', 'status' => 'active', 'days_ago' => 5, 'plan' => 'Trimestral', 'pay' => 'pending', 'method' => PaymentMethod::Cash->value],
            ['first_name' => 'Gabriela', 'last_name' => 'Flores Córdova', 'document_number' => '70901234', 'email' => 'gabriela.flores@demo.pe', 'phone' => '979876543', 'gender' => 'female', 'status' => 'active', 'days_ago' => 38, 'plan' => 'Mensual Full', 'pay' => 'paid', 'method' => PaymentMethod::Cash->value],
            ['first_name' => 'Rodrigo', 'last_name' => 'Sánchez León', 'document_number' => '71012345', 'email' => 'rodrigo.sanchez@demo.pe', 'phone' => '978765432', 'gender' => 'male', 'status' => 'active', 'days_ago' => 12, 'plan' => 'Promoción 2x1 Mensual', 'pay' => 'paid', 'method' => PaymentMethod::Yape->value],
            ['first_name' => 'Daniela', 'last_name' => 'Paredes Soto', 'document_number' => '71123456', 'email' => 'daniela.paredes@demo.pe', 'phone' => '977654321', 'gender' => 'female', 'status' => 'active', 'days_ago' => 12, 'plan' => null, 'pay' => null, 'method' => null],
            ['first_name' => 'Joaquín', 'last_name' => 'Ramírez Vega', 'document_number' => '71234567', 'email' => 'joaquin.ramirez@demo.pe', 'phone' => '976543210', 'gender' => 'male', 'status' => 'active', 'days_ago' => 0, 'plan' => 'Mensual Full', 'pay' => 'paid', 'method' => PaymentMethod::Plin->value],
            ['first_name' => 'Fernanda', 'last_name' => 'Cruz Salazar', 'document_number' => '71345678', 'email' => 'fernanda.cruz@demo.pe', 'phone' => '975432109', 'gender' => 'female', 'status' => 'frozen', 'days_ago' => 20, 'plan' => 'Trimestral', 'pay' => 'paid', 'method' => PaymentMethod::Transfer->value],
            ['first_name' => 'Renato', 'last_name' => 'Espinoza Díaz', 'document_number' => '71456789', 'email' => 'renato.espinoza@demo.pe', 'phone' => '974321098', 'gender' => 'male', 'status' => 'inactive', 'days_ago' => 42, 'plan' => 'Mensual Full', 'pay' => 'overdue', 'method' => PaymentMethod::Cash->value],
            ['first_name' => 'Paula', 'last_name' => 'Herrera Campos', 'document_number' => '71567890', 'email' => 'paula.herrera@demo.pe', 'phone' => '973210987', 'gender' => 'female', 'status' => 'active', 'days_ago' => 3, 'plan' => null, 'pay' => null, 'method' => null],
            ['first_name' => 'Martín', 'last_name' => 'Navarro Aguilar', 'document_number' => '71678901', 'email' => 'martin.navarro@demo.pe', 'phone' => '972109876', 'gender' => 'male', 'status' => 'active', 'days_ago' => 28, 'plan' => 'Mensual Full', 'pay' => 'paid', 'method' => PaymentMethod::Cash->value],
        ];

        $members = [];
        $promoParentMembership = null;

        foreach ($membersData as $index => $data) {
            $joinedAt = Carbon::today()->subDays($data['days_ago']);
            $planName = $data['plan'];
            $payState = $data['pay'];
            $method = $data['method'];

            $member = Member::updateOrCreate(
                ['tenant_id' => $tenant->id, 'document_number' => $data['document_number']],
                [
                    'first_name' => $data['first_name'],
                    'last_name' => $data['last_name'],
                    'document_type' => 'dni',
                    'email' => $data['email'],
                    'phone' => $data['phone'],
                    'gender' => $data['gender'],
                    'status' => $data['status'],
                    'birthdate' => $joinedAt->copy()->subYears(22 + ($index % 15))->toDateString(),
                    'address' => 'Av. Principal '.(120 + $index * 15).', Lima',
                    'joined_at' => $joinedAt->toDateString(),
                ],
            );

            $members[$data['document_number']] = $member;

            if ($planName === null) {
                continue;
            }

            $membershipPlan = $plans[$planName];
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

            if ($planName === 'Promoción 2x1 Mensual') {
                $promoParentMembership = $membership;
            }

            $invoice = InvoiceIssuer::forMembership($membership);

            if ($payState === 'paid') {
                $paidAt = $data['days_ago'] === 0
                    ? Carbon::now()->subHour()
                    : $startsOn->copy()->setTime(10 + ($index % 8), 15);

                $invoice->update([
                    'status' => InvoiceStatus::Paid->value,
                    'paid_at' => $paidAt,
                    'issue_date' => $startsOn->toDateString(),
                ]);

                Payment::firstOrCreate(
                    ['tenant_id' => $tenant->id, 'invoice_id' => $invoice->id],
                    [
                        'member_id' => $member->id,
                        'amount_cents' => $invoice->amount_cents,
                        'method' => $method,
                        'reference' => 'OP-'.str_pad((string) (100000 + $index * 37), 6, '0', STR_PAD_LEFT),
                        'paid_at' => $paidAt,
                    ],
                );
            } elseif ($payState === 'partial') {
                $partialCents = (int) round($invoice->amount_cents / 2);
                $paidAt = Carbon::now()->subHours(3);

                $invoice->update([
                    'status' => InvoiceStatus::Pending->value,
                    'issue_date' => $startsOn->toDateString(),
                ]);

                Payment::firstOrCreate(
                    ['tenant_id' => $tenant->id, 'invoice_id' => $invoice->id],
                    [
                        'member_id' => $member->id,
                        'amount_cents' => $partialCents,
                        'method' => $method,
                        'reference' => 'PAR-500120',
                        'paid_at' => $paidAt,
                    ],
                );
            } elseif ($payState === 'overdue') {
                $invoice->update([
                    'status' => InvoiceStatus::Overdue->value,
                    'issue_date' => $startsOn->toDateString(),
                    'due_date' => $startsOn->copy()->addDays(5)->toDateString(),
                ]);
            }
        }

        if ($promoParentMembership && isset($members['71123456'])) {
            Membership::firstOrCreate(
                [
                    'tenant_id' => $tenant->id,
                    'member_id' => $members['71123456']->id,
                    'starts_on' => $promoParentMembership->starts_on->toDateString(),
                ],
                [
                    'membership_plan_id' => $promoParentMembership->membership_plan_id,
                    'parent_membership_id' => $promoParentMembership->id,
                    'ends_on' => $promoParentMembership->ends_on->toDateString(),
                    'status' => 'active',
                    'price_cents' => 0,
                ],
            );
        }

        return $members;
    }

    private function seedClassesAndBookings(Tenant $tenant, User $admin, array $members): array
    {
        $classesData = [
            ['name' => 'Spinning', 'description' => 'Ciclismo indoor de alta intensidad con música motivadora.', 'duration_minutes' => 45, 'capacity' => 20],
            ['name' => 'Yoga Flow', 'description' => 'Movilidad articular, respiración y control corporal.', 'duration_minutes' => 60, 'capacity' => 18],
            ['name' => 'Cross Training', 'description' => 'Fuerza funcional y acondicionamiento metabólico.', 'duration_minutes' => 60, 'capacity' => 16],
            ['name' => 'Pilates Mat', 'description' => 'Fortalecimiento de core y postura.', 'duration_minutes' => 50, 'capacity' => 14],
            ['name' => 'Funcional HIIT', 'description' => 'Circuitos por intervalos para quemar calorías.', 'duration_minutes' => 45, 'capacity' => 18],
        ];

        $gymClasses = [];

        foreach ($classesData as $data) {
            $gymClasses[$data['name']] = GymClass::updateOrCreate(
                ['tenant_id' => $tenant->id, 'name' => $data['name']],
                [...$data, 'is_active' => true],
            );
        }

        $sessionData = [
            ['key' => 'spinning-yesterday', 'class' => 'Spinning', 'day' => -1, 'time' => '07:30', 'room' => 'Sala Spinning', 'capacity' => 20, 'status' => ClassSessionStatus::Completed->value],
            ['key' => 'cross-yesterday', 'class' => 'Cross Training', 'day' => -1, 'time' => '18:00', 'room' => 'Box Funcional', 'capacity' => 16, 'status' => ClassSessionStatus::Completed->value],
            ['key' => 'spinning-today', 'class' => 'Spinning', 'day' => 0, 'time' => '08:00', 'room' => 'Sala Spinning', 'capacity' => 20],
            ['key' => 'yoga-today', 'class' => 'Yoga Flow', 'day' => 0, 'time' => '10:00', 'room' => 'Sala Zen', 'capacity' => 18],
            ['key' => 'hiit-today', 'class' => 'Funcional HIIT', 'day' => 0, 'time' => '17:30', 'room' => 'Box Funcional', 'capacity' => 18],
            ['key' => 'cross-today', 'class' => 'Cross Training', 'day' => 0, 'time' => '19:00', 'room' => 'Box Funcional', 'capacity' => 16],
            ['key' => 'pilates-today', 'class' => 'Pilates Mat', 'day' => 0, 'time' => '20:00', 'room' => 'Sala Zen', 'capacity' => 14],
            ['key' => 'spinning-tomorrow', 'class' => 'Spinning', 'day' => 1, 'time' => '08:00', 'room' => 'Sala Spinning', 'capacity' => 20],
            ['key' => 'yoga-tomorrow', 'class' => 'Yoga Flow', 'day' => 1, 'time' => '10:00', 'room' => 'Sala Zen', 'capacity' => 18],
            ['key' => 'cross-tomorrow', 'class' => 'Cross Training', 'day' => 1, 'time' => '18:30', 'room' => 'Box Funcional', 'capacity' => 16],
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
                    'trainer_id' => $admin->id,
                    'room' => $data['room'],
                    'ends_at' => $startsAt->copy()->addMinutes($gymClass->duration_minutes)->toDateTimeString(),
                    'capacity' => $data['capacity'],
                    'status' => $data['status'] ?? ClassSessionStatus::Scheduled->value,
                ],
            );
        }

        $bookings = [
            ['session' => 'spinning-yesterday', 'doc' => '70123456', 'status' => BookingStatus::Attended->value],
            ['session' => 'spinning-yesterday', 'doc' => '70234567', 'status' => BookingStatus::Attended->value],
            ['session' => 'spinning-yesterday', 'doc' => '70345678', 'status' => BookingStatus::NoShow->value],
            ['session' => 'cross-yesterday', 'doc' => '70456789', 'status' => BookingStatus::Attended->value],
            ['session' => 'cross-yesterday', 'doc' => '70567890', 'status' => BookingStatus::Attended->value],
            ['session' => 'cross-yesterday', 'doc' => '70678901', 'status' => BookingStatus::NoShow->value],
            ['session' => 'cross-yesterday', 'doc' => '70890123', 'status' => BookingStatus::Cancelled->value],
            ['session' => 'spinning-today', 'doc' => '70123456', 'status' => BookingStatus::Attended->value],
            ['session' => 'spinning-today', 'doc' => '70345678', 'status' => BookingStatus::Attended->value],
            ['session' => 'spinning-today', 'doc' => '70234567', 'status' => BookingStatus::NoShow->value],
            ['session' => 'spinning-today', 'doc' => '71012345', 'status' => BookingStatus::Booked->value],
            ['session' => 'spinning-today', 'doc' => '71123456', 'status' => BookingStatus::Booked->value],
            ['session' => 'yoga-today', 'doc' => '70567890', 'status' => BookingStatus::Attended->value],
            ['session' => 'yoga-today', 'doc' => '70789012', 'status' => BookingStatus::Booked->value],
            ['session' => 'hiit-today', 'doc' => '70234567', 'status' => BookingStatus::Booked->value],
            ['session' => 'hiit-today', 'doc' => '70678901', 'status' => BookingStatus::Booked->value],
            ['session' => 'hiit-today', 'doc' => '71234567', 'status' => BookingStatus::Booked->value],
            ['session' => 'cross-today', 'doc' => '70456789', 'status' => BookingStatus::Booked->value],
            ['session' => 'cross-today', 'doc' => '70890123', 'status' => BookingStatus::Booked->value],
            ['session' => 'pilates-today', 'doc' => '70123456', 'status' => BookingStatus::Booked->value],
            ['session' => 'pilates-today', 'doc' => '70345678', 'status' => BookingStatus::Booked->value],
            ['session' => 'spinning-tomorrow', 'doc' => '70123456', 'status' => BookingStatus::Booked->value],
            ['session' => 'yoga-tomorrow', 'doc' => '70567890', 'status' => BookingStatus::Booked->value],
            ['session' => 'cross-tomorrow', 'doc' => '70456789', 'status' => BookingStatus::Booked->value],
        ];

        foreach ($bookings as $data) {
            $session = $sessions[$data['session']] ?? null;
            $member = $members[$data['doc']] ?? null;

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
                    'booked_by' => $admin->id,
                    'status' => $data['status'],
                    'booked_at' => $session->starts_at->copy()->subDay(),
                    'cancelled_at' => $data['status'] === BookingStatus::Cancelled->value ? $session->starts_at->copy()->subHours(4) : null,
                ],
            );
        }

        return $sessions;
    }

    private function seedAccessLogs(Tenant $tenant, User $admin, array $members, array $sessions): void
    {
        $historyPatterns = [
            '70123456' => ['days' => [1, 2, 4, 5, 6, 8], 'in' => '07:35', 'out' => '08:55', 'method' => AccessMethod::Qr->value],
            '70234567' => ['days' => [1, 3, 4, 6, 8, 9, 11, 13, 15, 16, 18, 20, 22, 24, 26], 'in' => '18:10', 'out' => '19:35', 'method' => AccessMethod::Card->value],
            '70345678' => ['days' => [1, 2, 4, 6, 7, 9, 11, 13, 14], 'in' => '08:05', 'out' => '09:20', 'method' => AccessMethod::Qr->value],
            '70456789' => ['days' => [1, 2], 'in' => '17:50', 'out' => '19:15', 'method' => AccessMethod::Qr->value],
            '70567890' => ['days' => [1, 2, 3, 5, 6, 8, 9, 10, 12, 14, 15, 17, 19, 21, 22, 24, 26, 28], 'in' => '09:25', 'out' => '10:45', 'method' => AccessMethod::Qr->value],
            '70678901' => ['days' => [1, 4, 8, 12, 15, 19, 22, 25], 'in' => '19:05', 'out' => '20:20', 'method' => AccessMethod::Manual->value],
            '70789012' => ['days' => [1], 'in' => '10:10', 'out' => '11:25', 'method' => AccessMethod::Qr->value],
            '70890123' => ['days' => [1, 3, 5], 'in' => '18:30', 'out' => '19:45', 'method' => AccessMethod::Manual->value],
            '70901234' => ['days' => [10, 12, 15, 18, 21, 24, 27, 30, 33, 36], 'in' => '07:50', 'out' => '09:05', 'method' => AccessMethod::Qr->value],
            '71012345' => ['days' => [1, 2, 4, 6, 8, 10, 12], 'in' => '10:15', 'out' => '11:30', 'method' => AccessMethod::Manual->value],
            '71123456' => ['days' => [1, 2, 4, 6, 8, 10, 12], 'in' => '10:16', 'out' => '11:31', 'method' => AccessMethod::Manual->value],
            '71345678' => ['days' => [12, 14, 16, 18, 20], 'in' => '08:40', 'out' => '09:50', 'method' => AccessMethod::Qr->value],
            '71456789' => ['days' => [18, 22, 26, 30, 34, 38], 'in' => '18:20', 'out' => '19:25', 'method' => AccessMethod::Manual->value],
            '71678901' => ['days' => [14, 18, 21, 24, 27], 'in' => '20:00', 'out' => '21:10', 'method' => AccessMethod::Card->value],
        ];

        $logs = [
            ['doc' => '70123456', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Qr->value, 'granted' => true, 'reason' => null, 'day' => 0, 'time' => '07:45', 'session' => 'spinning-today'],
            ['doc' => '70123456', 'dir' => AccessDirection::Out->value, 'method' => AccessMethod::Qr->value, 'granted' => true, 'reason' => null, 'day' => 0, 'time' => '09:10', 'session' => null],
            ['doc' => '70345678', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Qr->value, 'granted' => true, 'reason' => null, 'day' => 0, 'time' => '07:50', 'session' => 'spinning-today'],
            ['doc' => '70567890', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Manual->value, 'granted' => true, 'reason' => null, 'day' => 0, 'time' => '09:40', 'session' => 'yoga-today'],
            ['doc' => '70456789', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Qr->value, 'granted' => true, 'reason' => null, 'day' => 0, 'time' => '09:55', 'session' => null],
            ['doc' => '71012345', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Manual->value, 'granted' => true, 'reason' => null, 'day' => 0, 'time' => '10:15', 'session' => null],
            ['doc' => '71123456', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Manual->value, 'granted' => true, 'reason' => null, 'day' => 0, 'time' => '10:16', 'session' => null],
            ['doc' => '71234567', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Qr->value, 'granted' => true, 'reason' => null, 'day' => 0, 'time' => '10:30', 'session' => null],
            ['doc' => '71456789', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Manual->value, 'granted' => false, 'reason' => 'Cliente inactivo', 'day' => 0, 'time' => '10:40', 'session' => null],
            ['doc' => '71567890', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Manual->value, 'granted' => false, 'reason' => 'Sin membresía vigente', 'day' => 0, 'time' => '10:50', 'session' => null],
            ['doc' => '70901234', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Qr->value, 'granted' => false, 'reason' => 'Sin membresía vigente', 'day' => -2, 'time' => '08:15', 'session' => null],
            ['doc' => '71345678', 'dir' => AccessDirection::In->value, 'method' => AccessMethod::Manual->value, 'granted' => false, 'reason' => 'Cliente inactivo', 'day' => -4, 'time' => '09:10', 'session' => null],
        ];

        foreach ($historyPatterns as $doc => $pattern) {
            foreach ($pattern['days'] as $daysAgo) {
                $sessionKey = null;

                if ($daysAgo === 1 && in_array($doc, ['70123456', '70234567'], true)) {
                    $sessionKey = 'spinning-yesterday';
                } elseif ($daysAgo === 1 && in_array($doc, ['70456789', '70567890'], true)) {
                    $sessionKey = 'cross-yesterday';
                }

                $logs[] = [
                    'doc' => $doc,
                    'dir' => AccessDirection::In->value,
                    'method' => $pattern['method'],
                    'granted' => true,
                    'reason' => null,
                    'day' => -$daysAgo,
                    'time' => $pattern['in'],
                    'session' => $sessionKey,
                ];

                $logs[] = [
                    'doc' => $doc,
                    'dir' => AccessDirection::Out->value,
                    'method' => $pattern['method'],
                    'granted' => true,
                    'reason' => null,
                    'day' => -$daysAgo,
                    'time' => $pattern['out'],
                    'session' => null,
                ];
            }
        }

        foreach ($logs as $data) {
            $member = $members[$data['doc']] ?? null;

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
                    'registered_by' => $admin->id,
                    'direction' => $data['dir'],
                    'method' => $data['method'],
                    'granted' => $data['granted'],
                    'reason' => $data['reason'],
                ],
            );
        }
    }

    private function seedCashSessions(Tenant $tenant, User $admin): CashSession
    {
        $yesterdaySession = CashSession::firstOrCreate(
            ['tenant_id' => $tenant->id, 'status' => CashSessionStatus::Closed->value],
            [
                'opened_at' => Carbon::yesterday()->setTime(7, 0),
                'closed_at' => Carbon::yesterday()->setTime(21, 30),
                'opening_cents' => 10000,
                'counted_cents' => 34500,
                'expected_cents' => 34500,
                'difference_cents' => 0,
                'notes' => 'Cierre sin novedades.',
                'opened_by' => $admin->id,
                'closed_by' => $admin->id,
            ],
        );

        CashMovement::firstOrCreate(
            ['tenant_id' => $tenant->id, 'cash_session_id' => $yesterdaySession->id, 'concept' => 'Cobros del día anterior'],
            [
                'type' => CashMovementType::Income->value,
                'method' => PaymentMethod::Cash->value,
                'amount_cents' => 28000,
                'created_by' => $admin->id,
            ],
        );

        CashMovement::firstOrCreate(
            ['tenant_id' => $tenant->id, 'cash_session_id' => $yesterdaySession->id, 'concept' => 'Compra de insumos de limpieza'],
            [
                'type' => CashMovementType::Expense->value,
                'method' => PaymentMethod::Cash->value,
                'amount_cents' => 3500,
                'created_by' => $admin->id,
            ],
        );

        $openCash = CashSession::firstOrCreate(
            ['tenant_id' => $tenant->id, 'status' => CashSessionStatus::Open->value],
            [
                'opened_at' => Carbon::today()->setTime(7, 30),
                'opening_cents' => 15000,
                'notes' => 'Caja de turno mañana',
                'opened_by' => $admin->id,
            ],
        );

        CashMovement::firstOrCreate(
            ['tenant_id' => $tenant->id, 'cash_session_id' => $openCash->id, 'concept' => 'Pago de reposición de hielo y agua'],
            [
                'type' => CashMovementType::Expense->value,
                'method' => PaymentMethod::Cash->value,
                'amount_cents' => 2200,
                'created_by' => $admin->id,
            ],
        );

        return $openCash;
    }

    private function seedIncidents(Tenant $tenant, User $admin): void
    {
        $incidents = [
            [
                'title' => 'Cinta de correr #3 con ruido en banda',
                'description' => 'Al superar los 10 km/h la banda roza y emite vibración en el motor.',
                'location' => 'Zona de cardio',
                'priority' => IncidentPriority::Critical->value,
                'status' => IncidentStatus::Open->value,
                'assigned_to' => $admin->id,
            ],
            [
                'title' => 'Fuga leve en ducha 2 de vestuario',
                'description' => 'La llave mezcladora gotea incluso cerrada y genera charco en el pasillo.',
                'location' => 'Vestuario masculino',
                'priority' => IncidentPriority::High->value,
                'status' => IncidentStatus::InProgress->value,
                'assigned_to' => $admin->id,
            ],
            [
                'title' => 'Aire acondicionado de sala Spinning',
                'description' => 'Requiere limpieza de filtros antes del fin de semana.',
                'location' => 'Sala Spinning',
                'priority' => IncidentPriority::Medium->value,
                'status' => IncidentStatus::Open->value,
                'assigned_to' => $admin->id,
            ],
            [
                'title' => 'Cambio de foco LED en recepción',
                'description' => 'Panel LED parpadeaba sobre el mostrador principal.',
                'location' => 'Recepción',
                'priority' => IncidentPriority::Low->value,
                'status' => IncidentStatus::Resolved->value,
                'assigned_to' => $admin->id,
                'resolution' => 'Se reemplazó el panel LED y se verificó el interruptor.',
                'resolved_at' => Carbon::today()->setTime(9, 15),
            ],
        ];

        foreach ($incidents as $data) {
            Incident::updateOrCreate(
                ['tenant_id' => $tenant->id, 'title' => $data['title']],
                [...$data, 'reported_by' => $admin->id],
            );
        }
    }

    private function seedInventoryAndMovements(Tenant $tenant, User $admin): array
    {
        $itemsData = [
            ['name' => 'Agua mineral 625ml', 'sku' => 'BEB-001', 'category' => 'Bebidas', 'unit' => 'unidad', 'stock' => 36, 'min_stock' => 12, 'unit_cost_cents' => 120, 'sale_price_cents' => 350, 'supplier' => 'Distribuidora Andina', 'is_sellable' => true],
            ['name' => 'Bebida isotónica 500ml', 'sku' => 'BEB-002', 'category' => 'Bebidas', 'unit' => 'unidad', 'stock' => 18, 'min_stock' => 10, 'unit_cost_cents' => 250, 'sale_price_cents' => 600, 'supplier' => 'Distribuidora Andina', 'is_sellable' => true],
            ['name' => 'Batido de proteína Whey', 'sku' => 'SUP-001', 'category' => 'Suplementos', 'unit' => 'vaso', 'stock' => 22, 'min_stock' => 8, 'unit_cost_cents' => 550, 'sale_price_cents' => 1400, 'supplier' => 'NutriFit Perú', 'is_sellable' => true],
            ['name' => 'Barra proteica chocolate', 'sku' => 'SUP-002', 'category' => 'Suplementos', 'unit' => 'unidad', 'stock' => 5, 'min_stock' => 8, 'unit_cost_cents' => 450, 'sale_price_cents' => 950, 'supplier' => 'NutriFit Perú', 'is_sellable' => true],
            ['name' => 'Pre-entreno shot', 'sku' => 'SUP-003', 'category' => 'Suplementos', 'unit' => 'unidad', 'stock' => 14, 'min_stock' => 6, 'unit_cost_cents' => 350, 'sale_price_cents' => 850, 'supplier' => 'NutriFit Perú', 'is_sellable' => true],
            ['name' => 'Guantes de entrenamiento', 'sku' => 'ACC-001', 'category' => 'Accesorios', 'unit' => 'par', 'stock' => 7, 'min_stock' => 3, 'unit_cost_cents' => 1800, 'sale_price_cents' => 3900, 'supplier' => 'FitGear Lima', 'is_sellable' => true],
            ['name' => 'Candado para casillero', 'sku' => 'ACC-002', 'category' => 'Accesorios', 'unit' => 'unidad', 'stock' => 0, 'min_stock' => 4, 'unit_cost_cents' => 700, 'sale_price_cents' => 1500, 'supplier' => 'FitGear Lima', 'is_sellable' => true],
            ['name' => 'Toallas de microfibra', 'sku' => 'INS-001', 'category' => 'Limpieza', 'unit' => 'unidad', 'stock' => 45, 'min_stock' => 20, 'unit_cost_cents' => 800, 'sale_price_cents' => 0, 'supplier' => 'Textiles Norte', 'is_sellable' => false],
            ['name' => 'Desinfectante de máquinas', 'sku' => 'INS-002', 'category' => 'Limpieza', 'unit' => 'litro', 'stock' => 4, 'min_stock' => 6, 'unit_cost_cents' => 950, 'sale_price_cents' => 0, 'supplier' => 'CleanPro', 'is_sellable' => false],
            ['name' => 'Papel toalla industrial', 'sku' => 'INS-003', 'category' => 'Limpieza', 'unit' => 'rollo', 'stock' => 16, 'min_stock' => 8, 'unit_cost_cents' => 650, 'sale_price_cents' => 0, 'supplier' => 'CleanPro', 'is_sellable' => false],
        ];

        $items = [];

        foreach ($itemsData as $data) {
            $items[$data['sku']] = InventoryItem::updateOrCreate(
                ['tenant_id' => $tenant->id, 'name' => $data['name']],
                [...$data, 'is_active' => true],
            );
        }

        $movements = [
            ['sku' => 'BEB-001', 'type' => InventoryMovementType::Purchase->value, 'qty' => 48, 'cost' => 120, 'supplier' => 'Distribuidora Andina', 'ref' => 'F001-00412', 'days_ago' => 4],
            ['sku' => 'BEB-002', 'type' => InventoryMovementType::Purchase->value, 'qty' => 24, 'cost' => 250, 'supplier' => 'Distribuidora Andina', 'ref' => 'F001-00413', 'days_ago' => 3],
            ['sku' => 'SUP-001', 'type' => InventoryMovementType::Purchase->value, 'qty' => 30, 'cost' => 550, 'supplier' => 'NutriFit Perú', 'ref' => 'F002-00188', 'days_ago' => 2],
            ['sku' => 'SUP-002', 'type' => InventoryMovementType::Purchase->value, 'qty' => 12, 'cost' => 450, 'supplier' => 'NutriFit Perú', 'ref' => 'F002-00189', 'days_ago' => 1],
            ['sku' => 'ACC-001', 'type' => InventoryMovementType::Purchase->value, 'qty' => 10, 'cost' => 1800, 'supplier' => 'FitGear Lima', 'ref' => 'B001-00921', 'days_ago' => 5],
            ['sku' => 'INS-002', 'type' => InventoryMovementType::Consumption->value, 'qty' => -2, 'cost' => 950, 'supplier' => null, 'ref' => 'Limpieza diaria', 'days_ago' => 0],
        ];

        foreach ($movements as $data) {
            $item = $items[$data['sku']];

            InventoryMovement::firstOrCreate(
                [
                    'tenant_id' => $tenant->id,
                    'inventory_item_id' => $item->id,
                    'reference' => $data['ref'],
                    'type' => $data['type'],
                ],
                [
                    'user_id' => $admin->id,
                    'quantity' => $data['qty'],
                    'unit_cost_cents' => $data['cost'],
                    'total_cents' => $data['type'] === InventoryMovementType::Purchase->value ? abs($data['qty']) * $data['cost'] : 0,
                    'supplier' => $data['supplier'],
                    'notes' => $data['type'] === InventoryMovementType::Purchase->value ? 'Reposición de stock' : 'Consumo interno',
                    'occurred_at' => Carbon::today()->subDays($data['days_ago'])->setTime(9, 0),
                ],
            );
        }

        return $items;
    }

    private function seedPosSales(Tenant $tenant, User $admin, CashSession $openCash, array $members, array $items): void
    {
        $year = now()->format('Y');

        $salesData = [
            [
                'number' => "VTA-{$year}-00001",
                'doc' => '70123456',
                'day' => 0,
                'time' => '08:50',
                'method' => PaymentMethod::Yape->value,
                'breakdown' => null,
                'ref' => 'YAP-902311',
                'lines' => [['sku' => 'BEB-001', 'qty' => 2], ['sku' => 'SUP-002', 'qty' => 1]],
            ],
            [
                'number' => "VTA-{$year}-00002",
                'doc' => '70345678',
                'day' => 0,
                'time' => '09:15',
                'method' => 'mixed',
                'breakdown' => [
                    ['method' => 'cash', 'label' => 'Efectivo', 'amount_cents' => 1000],
                    ['method' => 'yape', 'label' => 'Yape', 'amount_cents' => 1000],
                ],
                'ref' => null,
                'lines' => [['sku' => 'SUP-001', 'qty' => 1], ['sku' => 'BEB-002', 'qty' => 1]],
            ],
            [
                'number' => "VTA-{$year}-00003",
                'doc' => null,
                'day' => 0,
                'time' => '10:05',
                'method' => PaymentMethod::Cash->value,
                'breakdown' => null,
                'ref' => null,
                'lines' => [['sku' => 'BEB-001', 'qty' => 1], ['sku' => 'SUP-003', 'qty' => 1]],
            ],
            [
                'number' => "VTA-{$year}-00004",
                'doc' => '70456789',
                'day' => 0,
                'time' => '10:25',
                'method' => PaymentMethod::Card->value,
                'breakdown' => null,
                'ref' => 'POS-77421',
                'lines' => [['sku' => 'ACC-001', 'qty' => 1], ['sku' => 'BEB-002', 'qty' => 1]],
            ],
            [
                'number' => "VTA-{$year}-00005",
                'doc' => '70567890',
                'day' => -1,
                'time' => '18:40',
                'method' => PaymentMethod::Plin->value,
                'breakdown' => null,
                'ref' => 'PLN-33019',
                'lines' => [['sku' => 'SUP-001', 'qty' => 2]],
            ],
            [
                'number' => "VTA-{$year}-00006",
                'doc' => '70678901',
                'day' => -2,
                'time' => '19:20',
                'method' => PaymentMethod::Cash->value,
                'breakdown' => null,
                'ref' => null,
                'lines' => [['sku' => 'BEB-001', 'qty' => 3], ['sku' => 'SUP-002', 'qty' => 2]],
            ],
        ];

        foreach ($salesData as $data) {
            if (PosSale::where('tenant_id', $tenant->id)->where('number', $data['number'])->exists()) {
                continue;
            }

            $totalCents = 0;
            $prepared = [];

            foreach ($data['lines'] as $line) {
                $item = $items[$line['sku']];
                $subtotal = $item->sale_price_cents * $line['qty'];
                $totalCents += $subtotal;
                $prepared[] = ['item' => $item, 'qty' => $line['qty'], 'subtotal' => $subtotal];
            }

            $soldAt = Carbon::today()->addDays($data['day'])->setTimeFromTimeString($data['time']);
            $cashCents = 0;

            if ($data['method'] === PaymentMethod::Cash->value) {
                $cashCents = $totalCents;
            } elseif (is_array($data['breakdown'])) {
                $cashCents = (int) collect($data['breakdown'])->where('method', 'cash')->sum('amount_cents');
            }

            $sale = PosSale::create([
                'tenant_id' => $tenant->id,
                'member_id' => $data['doc'] ? ($members[$data['doc']]?->id ?? null) : null,
                'cash_session_id' => $data['day'] === 0 && $cashCents > 0 ? $openCash->id : null,
                'user_id' => $admin->id,
                'number' => $data['number'],
                'total_cents' => $totalCents,
                'payment_method' => $data['method'],
                'payment_breakdown' => $data['breakdown'],
                'reference' => $data['ref'],
                'sold_at' => $soldAt,
            ]);

            foreach ($prepared as $row) {
                PosSaleItem::create([
                    'tenant_id' => $tenant->id,
                    'pos_sale_id' => $sale->id,
                    'inventory_item_id' => $row['item']->id,
                    'product_name' => $row['item']->name,
                    'quantity' => $row['qty'],
                    'unit_price_cents' => $row['item']->sale_price_cents,
                    'subtotal_cents' => $row['subtotal'],
                ]);
            }

            if ($data['day'] === 0 && $cashCents > 0) {
                CashMovement::create([
                    'tenant_id' => $tenant->id,
                    'cash_session_id' => $openCash->id,
                    'type' => CashMovementType::Income->value,
                    'method' => PaymentMethod::Cash->value,
                    'concept' => "Venta POS {$sale->number}",
                    'amount_cents' => $cashCents,
                    'created_by' => $admin->id,
                ]);
            }
        }
    }

    private function seedChecklists(Tenant $tenant, User $admin): void
    {
        $templates = [
            [
                'name' => 'Apertura del gimnasio',
                'description' => 'Rutina diaria antes de abrir al público.',
                'frequency' => ChecklistFrequency::Daily->value,
                'items' => ['Encender luces y ventilación', 'Verificar equipos de cardio', 'Revisar limpieza de vestuarios', 'Reponer stock de bebidas en recepción', 'Abrir caja del turno'],
            ],
            [
                'name' => 'Cierre del gimnasio',
                'description' => 'Rutina diaria al finalizar la jornada.',
                'frequency' => ChecklistFrequency::Daily->value,
                'items' => ['Apagar máquinas y audio', 'Realizar arqueo y cierre de caja', 'Verificar puertas y alarmas', 'Reportar incidencias pendientes'],
            ],
            [
                'name' => 'Mantenimiento semanal',
                'description' => 'Revisión preventiva de instalaciones y máquinas.',
                'frequency' => ChecklistFrequency::Weekly->value,
                'items' => ['Lubricar poleas y guías de fuerza', 'Revisar tensión de bandas en cintas', 'Verificar botiquín de primeros auxilios'],
            ],
        ];

        $created = [];

        foreach ($templates as $data) {
            $template = ChecklistTemplate::updateOrCreate(
                ['tenant_id' => $tenant->id, 'name' => $data['name']],
                ['description' => $data['description'], 'frequency' => $data['frequency'], 'is_active' => true],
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

            $created[$data['name']] = $template;
        }

        ChecklistRun::where('tenant_id', $tenant->id)
            ->whereDate('started_at', Carbon::today()->toDateString())
            ->delete();

        $opening = $created['Apertura del gimnasio'];
        $openingRun = ChecklistRun::create([
            'tenant_id' => $tenant->id,
            'checklist_template_id' => $opening->id,
            'completed_by' => $admin->id,
            'status' => ChecklistRunStatus::Completed->value,
            'started_at' => Carbon::today()->setTime(7, 15),
            'completed_at' => Carbon::today()->setTime(7, 40),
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

        $closing = $created['Cierre del gimnasio'];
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
    }

    private function seedAnnouncements(Tenant $tenant, User $admin, array $members): void
    {
        $announcements = [
            [
                'title' => 'Promoción 2x1 disponible todo el mes',
                'body' => 'Trae a un compañero y ambos entrenan 30 días pagando S/ 160 en un único recibo.',
                'audience' => AnnouncementAudience::All->value,
                'status' => AnnouncementStatus::Published->value,
                'pinned' => true,
                'published_at' => Carbon::today()->subDays(2)->setTime(9, 0),
            ],
            [
                'title' => 'Mantenimiento preventivo de zona cardio',
                'body' => 'El miércoles de 14:00 a 16:00 realizaremos mantenimiento a las cintas de correr.',
                'audience' => AnnouncementAudience::Members->value,
                'status' => AnnouncementStatus::Published->value,
                'pinned' => false,
                'published_at' => Carbon::today()->setTime(8, 15),
            ],
            [
                'title' => 'Nuevos horarios de Funcional HIIT',
                'body' => 'Sumamos sesiones a las 17:30 de lunes a viernes con cupo para 18 personas.',
                'audience' => AnnouncementAudience::All->value,
                'status' => AnnouncementStatus::Published->value,
                'pinned' => false,
                'published_at' => Carbon::yesterday()->setTime(11, 0),
            ],
            [
                'title' => 'Recordatorio de cierre de inventario mensual',
                'body' => 'Realizar conteo físico de bebidas y suplementos antes del cierre de mes.',
                'audience' => AnnouncementAudience::Staff->value,
                'status' => AnnouncementStatus::Draft->value,
                'pinned' => false,
                'published_at' => null,
            ],
        ];

        $published = [];

        foreach ($announcements as $data) {
            $announcement = Announcement::updateOrCreate(
                ['tenant_id' => $tenant->id, 'title' => $data['title']],
                [...$data, 'author_id' => $admin->id],
            );

            if ($announcement->status === AnnouncementStatus::Published) {
                $published[] = $announcement;
            }
        }

        if (isset($published[0])) {
            AnnouncementRead::firstOrCreate(
                ['tenant_id' => $tenant->id, 'announcement_id' => $published[0]->id, 'user_id' => $admin->id],
                ['read_at' => Carbon::today()->subDay()->setTime(10, 0)],
            );

            foreach (['70123456', '70234567', '70345678'] as $doc) {
                if (isset($members[$doc])) {
                    AnnouncementRead::firstOrCreate(
                        ['tenant_id' => $tenant->id, 'announcement_id' => $published[0]->id, 'member_id' => $members[$doc]->id],
                        ['read_at' => Carbon::today()->setTime(8, 30)],
                    );
                }
            }
        }
    }

    private function seedAuditLogs(Tenant $tenant, User $admin): void
    {
        $entries = [
            ['action' => 'tenant.activated', 'metadata' => ['tenant' => $tenant->name, 'slug' => $tenant->slug], 'hours_ago' => 48],
            ['action' => 'pos.stock_entry', 'metadata' => ['products' => 4, 'units' => 114, 'supplier' => 'Distribuidora Andina'], 'hours_ago' => 24],
            ['action' => 'payment.recorded', 'metadata' => ['method' => 'yape', 'amount_cents' => 9900], 'hours_ago' => 6],
            ['action' => 'pos.sale_created', 'metadata' => ['total_cents' => 2000, 'payment_method' => 'mixed'], 'hours_ago' => 2],
            ['action' => 'access.registered', 'metadata' => ['direction' => 'in', 'granted' => true], 'hours_ago' => 1],
        ];

        foreach ($entries as $entry) {
            AuditLog::firstOrCreate(
                ['tenant_id' => $tenant->id, 'action' => $entry['action']],
                [
                    'actor_type' => User::class,
                    'actor_id' => $admin->id,
                    'subject_type' => Tenant::class,
                    'subject_id' => $tenant->id,
                    'metadata' => $entry['metadata'],
                    'ip_address' => '127.0.0.1',
                    'created_at' => Carbon::now()->subHours($entry['hours_ago']),
                ],
            );
        }
    }
}
