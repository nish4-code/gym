<?php

namespace Database\Seeders;

use App\Models\SuperAdmin;
use Illuminate\Database\Seeder;

class SuperAdminSeeder extends Seeder
{
    public function run(): void
    {
        SuperAdmin::updateOrCreate(['email' => 'admin@pulso.test'], [
            'name' => 'Super Administrador',
            'password' => 'password',
        ]);
    }
}
