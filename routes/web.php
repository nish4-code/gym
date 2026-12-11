<?php

use App\Http\Controllers\Central\AuditLogController;
use App\Http\Controllers\Central\Auth\AuthenticatedSessionController as CentralAuthController;
use App\Http\Controllers\Central\DashboardController as CentralDashboardController;
use App\Http\Controllers\Central\PlanController;
use App\Http\Controllers\Central\TenantController;
use App\Http\Controllers\Portal\AnnouncementController as PortalAnnouncementController;
use App\Http\Controllers\Portal\Auth\AuthenticatedSessionController as PortalAuthController;
use App\Http\Controllers\Portal\DashboardController as PortalDashboardController;
use App\Http\Controllers\Portal\InvoiceController as PortalInvoiceController;
use App\Http\Controllers\Tenant\AccessController;
use App\Http\Controllers\Tenant\AnnouncementController;
use App\Http\Controllers\Tenant\Auth\AuthenticatedSessionController as TenantAuthController;
use App\Http\Controllers\Tenant\CashSessionController;
use App\Http\Controllers\Tenant\ClassBookingController;
use App\Http\Controllers\Tenant\ClassSessionController;
use App\Http\Controllers\Tenant\DashboardController as TenantDashboardController;
use App\Http\Controllers\Tenant\FinanceController;
use App\Http\Controllers\Tenant\GymClassController;
use App\Http\Controllers\Tenant\InvoiceController;
use App\Http\Controllers\Tenant\MemberController;
use App\Http\Controllers\Tenant\MembershipController;
use App\Http\Controllers\Tenant\MembershipPlanController;
use App\Http\Controllers\Tenant\OperationsController;
use App\Http\Controllers\Tenant\PaymentController;
use App\Http\Controllers\Tenant\PosController;
use App\Http\Controllers\Tenant\ReceiptController;
use App\Http\Controllers\Tenant\ReportController;
use App\Http\Controllers\Tenant\TeamController;
use App\Http\Middleware\EnsureTenantExists;
use App\Http\Middleware\EnsureTenantIsActive;
use App\Http\Middleware\EnsureTenantMember;
use App\Http\Middleware\EnsureTenantMembership;
use App\Support\TenantContext;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    if (TenantContext::get()) {
        return redirect(auth()->check() ? '/app' : '/login');
    }

    return redirect(auth('superadmin')->check() ? '/central' : '/central/login');
})->name('home');

Route::middleware(EnsureTenantExists::class)->group(function () {
    Route::middleware('signed')->group(function () {
        Route::get('/boleta/invoice/{invoice}', [ReceiptController::class, 'publicInvoice'])->name('tenant.public-receipts.invoice');
        Route::get('/boleta/pos/{sale}', [ReceiptController::class, 'publicPosSale'])->name('tenant.public-receipts.pos');
    });

    Route::middleware('guest:web')->group(function () {
        Route::get('/login', [TenantAuthController::class, 'create'])->name('tenant.login');
        Route::post('/login', [TenantAuthController::class, 'store'])->name('tenant.login.store');
    });

    Route::middleware(['auth:web', EnsureTenantMembership::class, EnsureTenantIsActive::class])->group(function () {
        Route::post('/logout', [TenantAuthController::class, 'destroy'])->name('tenant.logout');
        Route::get('/app', TenantDashboardController::class)->name('tenant.dashboard');

        Route::get('/app/team', [TeamController::class, 'index'])->name('tenant.team.index');
        Route::get('/app/team/create', [TeamController::class, 'create'])->name('tenant.team.create');
        Route::post('/app/team', [TeamController::class, 'store'])->name('tenant.team.store');
        Route::get('/app/team/{user}/edit', [TeamController::class, 'edit'])->name('tenant.team.edit');
        Route::patch('/app/team/{user}', [TeamController::class, 'update'])->name('tenant.team.update');
        Route::delete('/app/team/{user}', [TeamController::class, 'destroy'])->name('tenant.team.destroy');

        Route::middleware('module:members')->group(function () {
            Route::get('/app/members', [MemberController::class, 'index'])->name('tenant.members.index');
            Route::get('/app/members/export', [MemberController::class, 'export'])->name('tenant.members.export');
            Route::get('/app/members/create', [MemberController::class, 'create'])->name('tenant.members.create');
            Route::post('/app/members', [MemberController::class, 'store'])->name('tenant.members.store');
            Route::get('/app/members/{member}', [MemberController::class, 'show'])->name('tenant.members.show');
            Route::get('/app/members/{member}/edit', [MemberController::class, 'edit'])->name('tenant.members.edit');
            Route::patch('/app/members/{member}', [MemberController::class, 'update'])->name('tenant.members.update');
            Route::patch('/app/members/{member}/toggle-block', [MemberController::class, 'toggleBlock'])->name('tenant.members.toggle-block');
            Route::delete('/app/members/{member}', [MemberController::class, 'destroy'])->name('tenant.members.destroy');

            Route::post('/app/members/{member}/memberships', [MembershipController::class, 'store'])->name('tenant.memberships.store');
            Route::delete('/app/members/{member}/memberships/{membership}', [MembershipController::class, 'cancel'])->name('tenant.memberships.cancel');

            Route::get('/app/membership-plans', [MembershipPlanController::class, 'index'])->name('tenant.membership-plans.index');
            Route::get('/app/membership-plans/create', [MembershipPlanController::class, 'create'])->name('tenant.membership-plans.create');
            Route::post('/app/membership-plans', [MembershipPlanController::class, 'store'])->name('tenant.membership-plans.store');
            Route::get('/app/membership-plans/{plan}/edit', [MembershipPlanController::class, 'edit'])->name('tenant.membership-plans.edit');
            Route::patch('/app/membership-plans/{plan}', [MembershipPlanController::class, 'update'])->name('tenant.membership-plans.update');
            Route::delete('/app/membership-plans/{plan}', [MembershipPlanController::class, 'destroy'])->name('tenant.membership-plans.destroy');
        });

        Route::middleware('module:classes')->group(function () {
            Route::get('/app/classes', [GymClassController::class, 'index'])->name('tenant.classes.index');
            Route::post('/app/classes', [GymClassController::class, 'store'])->name('tenant.classes.store');
            Route::patch('/app/classes/{gymClass}', [GymClassController::class, 'update'])->name('tenant.classes.update');
            Route::delete('/app/classes/{gymClass}', [GymClassController::class, 'destroy'])->name('tenant.classes.destroy');

            Route::post('/app/classes/sessions', [ClassSessionController::class, 'store'])->name('tenant.classes.sessions.store');
            Route::get('/app/classes/sessions/{session}', [ClassSessionController::class, 'show'])->name('tenant.classes.sessions.show');
            Route::patch('/app/classes/sessions/{session}', [ClassSessionController::class, 'update'])->name('tenant.classes.sessions.update');
            Route::delete('/app/classes/sessions/{session}', [ClassSessionController::class, 'destroy'])->name('tenant.classes.sessions.destroy');

            Route::post('/app/classes/sessions/{session}/bookings', [ClassBookingController::class, 'store'])->name('tenant.classes.bookings.store');
            Route::patch('/app/classes/bookings/{booking}', [ClassBookingController::class, 'update'])->name('tenant.classes.bookings.update');
            Route::delete('/app/classes/bookings/{booking}', [ClassBookingController::class, 'destroy'])->name('tenant.classes.bookings.destroy');
        });

        Route::middleware('module:access')->group(function () {
            Route::get('/app/access', [AccessController::class, 'index'])->name('tenant.access.index');
            Route::get('/app/access/history', [AccessController::class, 'history'])->name('tenant.access.history');
            Route::get('/app/access/members', [AccessController::class, 'lookup'])->middleware('throttle:120,1')->name('tenant.access.members');
            Route::post('/app/access', [AccessController::class, 'store'])->name('tenant.access.store');
        });

        Route::middleware('module:reports')->group(function () {
            Route::get('/app/reports', [ReportController::class, 'index'])->name('tenant.reports.index');
            Route::get('/app/reports/export', [ReportController::class, 'export'])->name('tenant.reports.export');
        });

        Route::middleware('module:maintenance')->group(function () {
            Route::get('/app/operations', [OperationsController::class, 'index'])->name('tenant.operations.index');

            Route::post('/app/operations/incidents', [OperationsController::class, 'storeIncident'])->name('tenant.incidents.store');
            Route::patch('/app/operations/incidents/{incident}', [OperationsController::class, 'updateIncident'])->name('tenant.incidents.update');
            Route::delete('/app/operations/incidents/{incident}', [OperationsController::class, 'destroyIncident'])->name('tenant.incidents.destroy');

            Route::post('/app/operations/inventory', [OperationsController::class, 'storeItem'])->name('tenant.inventory.store');
            Route::patch('/app/operations/inventory/{item}', [OperationsController::class, 'updateItem'])->name('tenant.inventory.update');
            Route::delete('/app/operations/inventory/{item}', [OperationsController::class, 'destroyItem'])->name('tenant.inventory.destroy');
            Route::post('/app/operations/inventory/{item}/movements', [OperationsController::class, 'storeMovement'])->name('tenant.inventory.movements.store');

            Route::post('/app/operations/checklists', [OperationsController::class, 'storeChecklist'])->name('tenant.checklists.store');
            Route::patch('/app/operations/checklists/{checklist}', [OperationsController::class, 'updateChecklist'])->name('tenant.checklists.update');
            Route::delete('/app/operations/checklists/{checklist}', [OperationsController::class, 'destroyChecklist'])->name('tenant.checklists.destroy');
            Route::post('/app/operations/checklists/{checklist}/runs', [OperationsController::class, 'startChecklist'])->name('tenant.checklists.runs.store');
            Route::patch('/app/operations/runs/{run}/items/{item}', [OperationsController::class, 'toggleChecklistItem'])->name('tenant.checklists.items.toggle');
            Route::post('/app/operations/runs/{run}/complete', [OperationsController::class, 'completeChecklist'])->name('tenant.checklists.runs.complete');
        });

        Route::middleware('module:communication')->group(function () {
            Route::get('/app/announcements', [AnnouncementController::class, 'index'])->name('tenant.announcements.index');
            Route::post('/app/announcements', [AnnouncementController::class, 'store'])->name('tenant.announcements.store');
            Route::patch('/app/announcements/{announcement}', [AnnouncementController::class, 'update'])->name('tenant.announcements.update');
            Route::post('/app/announcements/{announcement}/publish', [AnnouncementController::class, 'publish'])->name('tenant.announcements.publish');
            Route::post('/app/announcements/{announcement}/resend', [AnnouncementController::class, 'resend'])->name('tenant.announcements.resend');
            Route::post('/app/announcements/{announcement}/read', [AnnouncementController::class, 'read'])->name('tenant.announcements.read');
            Route::post('/app/announcements/read-all', [AnnouncementController::class, 'readAll'])->name('tenant.announcements.read-all');
            Route::post('/app/announcements/{announcement}/archive', [AnnouncementController::class, 'archive'])->name('tenant.announcements.archive');
            Route::delete('/app/announcements/{announcement}', [AnnouncementController::class, 'destroy'])->name('tenant.announcements.destroy');
        });

        Route::middleware('module:payments')->group(function () {
            Route::get('/app/invoices', [InvoiceController::class, 'index'])->name('tenant.invoices.index');
            Route::get('/app/invoices/{invoice}', [InvoiceController::class, 'show'])->name('tenant.invoices.show');
            Route::post('/app/invoices/{invoice}/payments', [PaymentController::class, 'store'])->name('tenant.invoices.payments.store');
            Route::post('/app/invoices/{invoice}/reminder', [InvoiceController::class, 'remind'])->name('tenant.invoices.reminder');
            Route::delete('/app/invoices/{invoice}', [InvoiceController::class, 'cancel'])->name('tenant.invoices.cancel');

            Route::get('/app/cash', [CashSessionController::class, 'index'])->name('tenant.cash.index');
            Route::post('/app/cash', [CashSessionController::class, 'open'])->name('tenant.cash.open');
            Route::post('/app/cash/movements', [CashSessionController::class, 'storeMovement'])->name('tenant.cash.movements.store');
            Route::post('/app/cash/{cashSession}/close', [CashSessionController::class, 'close'])->name('tenant.cash.close');

            Route::get('/app/pos', [PosController::class, 'index'])->name('tenant.pos.index');
            Route::get('/app/pos/sales', [PosController::class, 'sales'])->name('tenant.pos.sales');
            Route::get('/app/pos/members', [PosController::class, 'lookupMembers'])->middleware('throttle:120,1')->name('tenant.pos.members');
            Route::post('/app/pos/stock', [PosController::class, 'storeStock'])->name('tenant.pos.stock.store');
            Route::post('/app/pos/products', [PosController::class, 'storeProduct'])->name('tenant.pos.products.store');
            Route::patch('/app/pos/products/{item}', [PosController::class, 'updateProduct'])->name('tenant.pos.products.update');
            Route::post('/app/pos/sales', [PosController::class, 'storeSale'])->name('tenant.pos.sales.store');

            Route::get('/app/finances', [FinanceController::class, 'index'])->name('tenant.finances.index');
            Route::post('/app/finances/expenses', [FinanceController::class, 'storeExpense'])->name('tenant.finances.expenses.store');
            Route::delete('/app/finances/expenses/{expense}', [FinanceController::class, 'destroyExpense'])->name('tenant.finances.expenses.destroy');

            Route::get('/app/receipts/invoice/{invoice}', [ReceiptController::class, 'invoice'])->name('tenant.receipts.invoice');
            Route::get('/app/receipts/pos/{sale}', [ReceiptController::class, 'posSale'])->name('tenant.receipts.pos');
            Route::get('/app/receipts/{type}/{id}/links', [ReceiptController::class, 'signedLinks'])->name('tenant.receipts.links');
        });
    });
});

Route::middleware(EnsureTenantExists::class)
    ->prefix('portal')
    ->name('portal.')
    ->group(function () {
        Route::get('login', [PortalAuthController::class, 'create'])->name('login');
        Route::post('login', [PortalAuthController::class, 'store'])->middleware('throttle:6,1')->name('login.store');

        Route::middleware(['auth:member', EnsureTenantMember::class, EnsureTenantIsActive::class])->group(function () {
            Route::post('logout', [PortalAuthController::class, 'destroy'])->name('logout');
            Route::get('/', PortalDashboardController::class)->name('dashboard');
            Route::get('announcements', [PortalAnnouncementController::class, 'index'])->name('announcements.index');
            Route::post('announcements/read-all', [PortalAnnouncementController::class, 'readAll'])->name('announcements.read-all');
            Route::post('announcements/{announcement}/read', [PortalAnnouncementController::class, 'read'])->name('announcements.read');
            Route::get('invoices', [PortalInvoiceController::class, 'index'])->name('invoices.index');
        });
    });

Route::prefix('central')
    ->name('central.')
    ->group(function () {
        Route::middleware('guest:superadmin')->group(function () {
            Route::get('login', [CentralAuthController::class, 'create'])->name('login');
            Route::post('login', [CentralAuthController::class, 'store'])->name('login.store');
        });

        Route::middleware('auth:superadmin')->group(function () {
            Route::post('logout', [CentralAuthController::class, 'destroy'])->name('logout');
            Route::get('/', CentralDashboardController::class)->name('dashboard');
            Route::get('plan', fn () => Inertia::render('central/plan', [
                'phases' => config('phases'),
            ]))->name('plan');
            Route::get('tenants', [TenantController::class, 'index'])->name('tenants.index');
            Route::get('tenants/create', [TenantController::class, 'create'])->name('tenants.create');
            Route::post('tenants', [TenantController::class, 'store'])->name('tenants.store');
            Route::get('tenants/{tenant}', [TenantController::class, 'show'])->name('tenants.show');
            Route::patch('tenants/{tenant}', [TenantController::class, 'update'])->name('tenants.update');
            Route::patch('tenants/{tenant}/status', [TenantController::class, 'updateStatus'])->name('tenants.status');
            Route::patch('tenants/{tenant}/modules', [TenantController::class, 'updateModules'])->name('tenants.modules');
            Route::post('tenants/{tenant}/users', [TenantController::class, 'storeUser'])->name('tenants.users.store');
            Route::patch('tenants/{tenant}/users/{user}', [TenantController::class, 'updateUser'])->name('tenants.users.update');
            Route::get('plans', [PlanController::class, 'index'])->name('plans.index');
            Route::post('plans', [PlanController::class, 'store'])->name('plans.store');
            Route::patch('plans/{plan}', [PlanController::class, 'update'])->name('plans.update');
            Route::get('audit', [AuditLogController::class, 'index'])->name('audit.index');
        });
    });
