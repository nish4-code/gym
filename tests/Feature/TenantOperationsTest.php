<?php

namespace Tests\Feature;

use App\Enums\AnnouncementAudience;
use App\Enums\AnnouncementStatus;
use App\Enums\ChecklistFrequency;
use App\Enums\ChecklistRunStatus;
use App\Enums\IncidentPriority;
use App\Enums\IncidentStatus;
use App\Enums\InventoryMovementType;
use App\Models\Announcement;
use App\Models\ChecklistRun;
use App\Models\ChecklistRunItem;
use App\Models\ChecklistTemplate;
use App\Models\ChecklistTemplateItem;
use App\Models\Incident;
use App\Models\InventoryItem;
use App\Models\Plan;
use App\Models\Tenant;
use App\Models\User;
use App\Support\TenantContext;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TenantOperationsTest extends TestCase
{
    use RefreshDatabase;

    private ?Plan $defaultPlan = null;

    protected function tearDown(): void
    {
        TenantContext::clear();
        parent::tearDown();
    }

    public function test_operations_page_is_available_to_all_staff(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $manager = $this->user($tenant, 'manager');
        $reception = $this->user($tenant, 'reception');
        $trainer = $this->user($tenant, 'trainer');
        $member = $this->user($tenant, 'member');

        $this->incident($tenant, $admin, ['title' => 'Equipo averiado']);
        $this->item($tenant, ['name' => 'Toallas', 'stock' => 10, 'min_stock' => 4]);

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/operations')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/operations/index')
                ->where('can.manage_incidents', true)
                ->where('can.manage_inventory', true)
                ->where('can.manage_checklists', true)
                ->where('stats.open_incidents', 1)
                ->where('stats.inventory_items', 1)
                ->has('incidents', 1)
                ->has('items', 1));

        $this->actingAs($manager)
            ->get('http://demo.localhost/app/operations')
            ->assertOk();

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/operations')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('can.manage_incidents', false)
                ->where('can.manage_inventory', false)
                ->where('can.manage_checklists', false));

        $this->actingAs($trainer)
            ->get('http://demo.localhost/app/operations')
            ->assertOk();

        $this->actingAs($member)
            ->get('http://demo.localhost/app/operations')
            ->assertForbidden();

        $this->actingAs($admin)
            ->get('http://demo.localhost/app')
            ->assertInertia(fn (Assert $page) => $page
                ->where('auth.user.permissions.view_incidents', true)
                ->where('auth.user.permissions.manage_incidents', true)
                ->where('auth.user.permissions.view_announcements', true));
    }

    public function test_operations_and_announcements_require_their_modules(): void
    {
        $tenant = $this->tenant(['modules' => ['members', 'payments']]);
        $admin = $this->user($tenant, 'admin');

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/operations')
            ->assertNotFound();

        $this->actingAs($admin)
            ->get('http://demo.localhost/app/announcements')
            ->assertNotFound();
    }

    public function test_incident_lifecycle_and_permissions(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $reception = $this->user($tenant, 'reception');
        $trainer = $this->user($tenant, 'trainer');

        $this->actingAs($reception)
            ->post('http://demo.localhost/app/operations/incidents', [
                'title' => 'Ventana rota',
                'description' => 'La ventana de la sala 1 no cierra.',
                'location' => 'Sala 1',
                'priority' => IncidentPriority::High->value,
                'assigned_to' => $trainer->id,
            ])
            ->assertRedirect();

        $incident = Incident::query()->firstOrFail();
        $this->assertSame($reception->id, $incident->reported_by);
        $this->assertSame(IncidentStatus::Open, $incident->status);

        $this->actingAs($reception)
            ->patch('http://demo.localhost/app/operations/incidents/'.$incident->id, [
                'priority' => IncidentPriority::Low->value,
                'status' => IncidentStatus::InProgress->value,
            ])
            ->assertForbidden();

        $this->actingAs($admin)
            ->patch('http://demo.localhost/app/operations/incidents/'.$incident->id, [
                'priority' => IncidentPriority::Medium->value,
                'status' => IncidentStatus::Resolved->value,
                'assigned_to' => $trainer->id,
                'resolution' => 'Se sustituyo el cristal.',
            ])
            ->assertRedirect();

        $incident->refresh();
        $this->assertSame(IncidentStatus::Resolved, $incident->status);
        $this->assertSame('Se sustituyo el cristal.', $incident->resolution);
        $this->assertNotNull($incident->resolved_at);
        $this->assertDatabaseHas('audit_logs', ['action' => 'incident.updated', 'subject_id' => $incident->id]);

        $this->actingAs($admin)
            ->delete('http://demo.localhost/app/operations/incidents/'.$incident->id)
            ->assertRedirect();

        $this->assertSoftDeleted('incidents', ['id' => $incident->id]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'incident.deleted', 'subject_id' => $incident->id]);
    }

    public function test_resolved_incidents_require_a_resolution(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $incident = $this->incident($tenant, $admin);

        $this->actingAs($admin)
            ->from('http://demo.localhost/app/operations')
            ->patch('http://demo.localhost/app/operations/incidents/'.$incident->id, [
                'priority' => IncidentPriority::Medium->value,
                'status' => IncidentStatus::Resolved->value,
            ])
            ->assertSessionHasErrors('resolution');
    }

    public function test_inventory_movements_update_stock_and_validate_availability(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $reception = $this->user($tenant, 'reception');

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/operations/inventory', [
                'name' => 'Botellas de agua',
                'sku' => 'WAT-500',
                'category' => 'Bar',
                'unit' => 'botella',
                'stock' => 10,
                'min_stock' => 8,
                'unit_cost_cents' => 60,
                'supplier' => 'Aguas del Valle',
            ])
            ->assertRedirect();

        $item = InventoryItem::query()->firstOrFail();
        $this->assertSame(10, $item->stock);
        $this->assertDatabaseHas('inventory_movements', [
            'inventory_item_id' => $item->id,
            'type' => InventoryMovementType::Adjustment->value,
            'quantity' => 10,
        ]);

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/operations/inventory/'.$item->id.'/movements', [
                'type' => InventoryMovementType::Purchase->value,
                'quantity' => 6,
                'unit_cost_cents' => 70,
                'supplier' => 'Aguas del Valle',
                'reference' => 'OC-77',
            ])
            ->assertRedirect();

        $this->assertSame(16, $item->fresh()->stock);
        $this->assertSame(70, $item->fresh()->unit_cost_cents);
        $this->assertDatabaseHas('inventory_movements', [
            'inventory_item_id' => $item->id,
            'type' => InventoryMovementType::Purchase->value,
            'quantity' => 6,
            'total_cents' => 420,
        ]);

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/operations/inventory/'.$item->id.'/movements', [
                'type' => InventoryMovementType::Consumption->value,
                'quantity' => 4,
            ])
            ->assertRedirect();

        $this->assertSame(12, $item->fresh()->stock);
        $this->assertDatabaseHas('inventory_movements', [
            'inventory_item_id' => $item->id,
            'type' => InventoryMovementType::Consumption->value,
            'quantity' => -4,
        ]);

        $this->actingAs($admin)
            ->from('http://demo.localhost/app/operations')
            ->post('http://demo.localhost/app/operations/inventory/'.$item->id.'/movements', [
                'type' => InventoryMovementType::Consumption->value,
                'quantity' => 100,
            ])
            ->assertSessionHasErrors('quantity');

        $this->assertSame(12, $item->fresh()->stock);

        $this->actingAs($reception)
            ->post('http://demo.localhost/app/operations/inventory', [
                'name' => 'Sin permiso',
                'unit' => 'unidad',
                'stock' => 1,
                'min_stock' => 1,
                'unit_cost_cents' => 100,
            ])
            ->assertForbidden();
    }

    public function test_checklists_can_be_configured_executed_and_completed(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $trainer = $this->user($tenant, 'trainer');

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/operations/checklists', [
                'name' => 'Apertura',
                'description' => 'Rutina de apertura',
                'frequency' => ChecklistFrequency::Daily->value,
                'is_active' => true,
                'items' => [
                    ['label' => 'Encender luces'],
                    ['label' => 'Revisar equipos'],
                ],
            ])
            ->assertRedirect();

        $template = ChecklistTemplate::query()->firstOrFail();
        $this->assertSame(2, $template->items()->count());

        $this->actingAs($trainer)
            ->post('http://demo.localhost/app/operations/checklists/'.$template->id.'/runs')
            ->assertRedirect();

        $run = ChecklistRun::query()->firstOrFail();
        $this->assertSame(ChecklistRunStatus::Pending, $run->status);
        $this->assertSame(2, $run->items()->count());

        $this->actingAs($trainer)
            ->post('http://demo.localhost/app/operations/runs/'.$run->id.'/complete')
            ->assertSessionHas('error');

        foreach (ChecklistRunItem::query()->where('checklist_run_id', $run->id)->get() as $item) {
            $this->actingAs($trainer)
                ->patch('http://demo.localhost/app/operations/runs/'.$run->id.'/items/'.$item->id)
                ->assertRedirect();
        }

        $this->assertTrue($run->items()->where('is_done', false)->doesntExist());

        $this->actingAs($trainer)
            ->post('http://demo.localhost/app/operations/runs/'.$run->id.'/complete')
            ->assertRedirect();

        $run->refresh();
        $this->assertSame(ChecklistRunStatus::Completed, $run->status);
        $this->assertSame($trainer->id, $run->completed_by);
        $this->assertNotNull($run->completed_at);
        $this->assertDatabaseHas('audit_logs', ['action' => 'checklist.completed', 'subject_id' => $run->id]);
    }

    public function test_announcements_support_drafts_publication_and_archiving(): void
    {
        $tenant = $this->tenant();
        $admin = $this->user($tenant, 'admin');
        $manager = $this->user($tenant, 'manager');
        $reception = $this->user($tenant, 'reception');

        $this->actingAs($manager)
            ->post('http://demo.localhost/app/announcements', [
                'title' => 'Nueva tarifa',
                'body' => 'La tarifa de invitaciones cambia el proximo mes.',
                'audience' => AnnouncementAudience::All->value,
                'pinned' => true,
                'publish' => false,
            ])
            ->assertRedirect();

        $announcement = Announcement::query()->firstOrFail();
        $this->assertSame(AnnouncementStatus::Draft, $announcement->status);
        $this->assertNull($announcement->published_at);

        $this->actingAs($reception)
            ->post('http://demo.localhost/app/announcements', [
                'title' => 'Sin permiso',
                'body' => 'No deberia publicarse.',
                'audience' => AnnouncementAudience::Staff->value,
            ])
            ->assertForbidden();

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/announcements/'.$announcement->id.'/publish')
            ->assertRedirect();

        $announcement->refresh();
        $this->assertSame(AnnouncementStatus::Published, $announcement->status);
        $this->assertNotNull($announcement->published_at);

        $this->actingAs($reception)
            ->get('http://demo.localhost/app/announcements')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('tenant/announcements/index')
                ->where('can_manage', false)
                ->has('announcements', 1));

        $this->actingAs($admin)
            ->post('http://demo.localhost/app/announcements/'.$announcement->id.'/archive')
            ->assertRedirect();

        $this->assertSame(AnnouncementStatus::Archived, $announcement->fresh()->status);
        $this->assertDatabaseHas('audit_logs', ['action' => 'announcement.published', 'subject_id' => $announcement->id]);
        $this->assertDatabaseHas('audit_logs', ['action' => 'announcement.archived', 'subject_id' => $announcement->id]);
    }

    public function test_operations_are_isolated_by_tenant(): void
    {
        $tenantA = $this->tenant();
        $tenantB = $this->tenant(['slug' => 'otro', 'domain' => 'otro.localhost']);
        $adminA = $this->user($tenantA, 'admin');
        $adminB = $this->user($tenantB, 'admin', ['email' => 'admin@otro.test']);

        $incidentB = $this->incident($tenantB, $adminB, ['title' => 'Solo del tenant B']);
        $itemB = $this->item($tenantB, ['name' => 'Solo B']);
        $templateB = $this->template($tenantB, 'Solo B');

        $this->actingAs($adminA)
            ->get('http://demo.localhost/app/operations')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->has('incidents', 0)
                ->has('items', 0)
                ->has('templates', 0));

        $this->actingAs($adminA)
            ->patch('http://demo.localhost/app/operations/incidents/'.$incidentB->id, [
                'priority' => IncidentPriority::Low->value,
                'status' => IncidentStatus::InProgress->value,
            ])
            ->assertNotFound();

        $this->actingAs($adminA)
            ->delete('http://demo.localhost/app/operations/inventory/'.$itemB->id)
            ->assertNotFound();

        $this->actingAs($adminA)
            ->post('http://demo.localhost/app/operations/checklists/'.$templateB->id.'/runs')
            ->assertNotFound();
    }

    private function plan(array $attributes = []): Plan
    {
        return Plan::create(array_merge([
            'name' => 'Enterprise',
            'slug' => 'enterprise',
            'price_cents' => 19900,
            'max_users' => 50,
            'max_members' => 5000,
            'modules' => ['members', 'payments', 'classes', 'access', 'reports', 'maintenance', 'communication'],
        ], $attributes));
    }

    private function tenant(array $attributes = []): Tenant
    {
        $attributes['plan_id'] ??= $this->defaultPlan()->id;

        return Tenant::create(array_merge([
            'name' => 'Gimnasio Demo',
            'slug' => 'demo',
            'domain' => 'demo.localhost',
            'status' => 'active',
            'modules' => ['members', 'payments', 'classes', 'access', 'reports', 'maintenance', 'communication'],
        ], $attributes));
    }

    private function defaultPlan(): Plan
    {
        return $this->defaultPlan ??= $this->plan();
    }

    private function user(Tenant $tenant, string $role, array $attributes = []): User
    {
        return User::create(array_merge([
            'tenant_id' => $tenant->id,
            'name' => ucfirst($role).' Demo',
            'email' => $role.'@demo.test',
            'password' => 'password',
            'role' => $role,
        ], $attributes));
    }

    private function incident(Tenant $tenant, User $reporter, array $attributes = []): Incident
    {
        return Incident::create(array_merge([
            'tenant_id' => $tenant->id,
            'reported_by' => $reporter->id,
            'title' => 'Incidencia de prueba',
            'description' => 'Descripcion de prueba',
            'location' => 'Sala 1',
            'priority' => IncidentPriority::Medium->value,
            'status' => IncidentStatus::Open->value,
        ], $attributes));
    }

    private function item(Tenant $tenant, array $attributes = []): InventoryItem
    {
        return InventoryItem::create(array_merge([
            'tenant_id' => $tenant->id,
            'name' => 'Toallas',
            'sku' => 'TOW-001',
            'category' => 'Limpieza',
            'unit' => 'unidad',
            'stock' => 20,
            'min_stock' => 5,
            'unit_cost_cents' => 800,
            'supplier' => 'Textiles Norte',
            'is_active' => true,
        ], $attributes));
    }

    private function template(Tenant $tenant, string $name): ChecklistTemplate
    {
        $template = ChecklistTemplate::create([
            'tenant_id' => $tenant->id,
            'name' => $name,
            'description' => 'Rutina de prueba',
            'frequency' => ChecklistFrequency::Daily->value,
            'is_active' => true,
        ]);

        foreach (['Tarea uno', 'Tarea dos'] as $position => $label) {
            ChecklistTemplateItem::create([
                'tenant_id' => $tenant->id,
                'checklist_template_id' => $template->id,
                'label' => $label,
                'position' => $position,
            ]);
        }

        return $template;
    }
}
