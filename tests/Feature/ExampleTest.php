<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class ExampleTest extends TestCase
{
    use RefreshDatabase;

    public function test_the_application_redirects_to_the_central_login(): void
    {
        $response = $this->get('/');

        $response->assertRedirect('/central/login');
    }
}
