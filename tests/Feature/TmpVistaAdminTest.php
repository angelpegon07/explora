<?php
namespace Tests\Feature;
use App\Models\Pedigital\Usuario;
use Illuminate\Database\Connection;
use Tests\TestCase;
/** TEMPORAL: se borra tras usarlo. */
class TmpVistaAdminTest extends TestCase
{
    public function test_vuelca(): void
    {
        $this->conEscrituraEnPedigital(function (Connection $db): void {
            $db->table('users')->where('id', 1)->update(['tipo_usuario' => 'Administrador']);
        });
        $u = Usuario::findOrFail(1);
        $h = $this->actingAs($u, 'web')->get('/admin/usuarios')->getContent();
        $l = $this->actingAs($u, 'web')->postJson('/admin/usuarios/lista', ['page' => 1])->json();
        $h = str_replace('http://localhost:8000', '', $h);
        $h = str_replace('</body>', '<script>document.getElementById("trRegistros").innerHTML='.json_encode($l['usuarios']).';</script></body>', $h);
        file_put_contents(public_path('_tmp_usuarios.html'), $h);
        $this->assertTrue(true);
    }
}
