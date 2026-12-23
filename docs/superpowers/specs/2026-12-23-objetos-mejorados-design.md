# Armas, armaduras, escudos y munición «+1», «+2» y «+3» — Diseño

**Estado:** hecho el 23 de diciembre de 2026.

## 1. Qué se quiere y por qué

Un personaje con una «Espada larga +1» no se puede representar hoy: el catálogo trae la espada normal, pero no sus versiones
mejoradas, porque 5etools las guarda aparte, como una regla que se aplica sobre un objeto base. Se quiere poder llevarlas en la
ficha, que los números salgan bien y que lleguen a FoundryVTT.

### Fuera de esta versión

- Las otras 60 armas y armaduras mágicas del Manual del DM de 2024 que faltan y también se aplican sobre un objeto base (Lengua de
  fuego, Vengadora sagrada, armadura de mithral…). Podrán apoyarse en esto más adelante.
- Que «Actualizar Roll2Go» traiga una mejora puesta a mano en FoundryVTT.
- Sumar la munición mejorada a los ataques de la ficha: Roll2Go no sabe con qué munición se dispara. FoundryVTT sí la suma.

## 2. Formas de hacerlo

| Forma | A favor | En contra |
| --- | --- | --- |
| **Mejora en la línea del inventario (elegida)** | El catálogo no crece, vale para cualquier libro, también los propios | No se encuentra buscando «+1» en el catálogo |
| Una entrada por combinación | Se busca como cualquier objeto | Unas 180 entradas solo para 2024, y escribirlas en la base de datos |
| Todas las variantes mágicas a la vez | Más completo | Cada una tiene sus reglas; muchas quedarían solo con texto |

El usuario eligió la primera el 23 de diciembre de 2026.

## 3. Cómo se usa

En «Gestionar inventario», al desplegar un objeto, junto a la cantidad y las notas:

```
Espada larga                                   [Equipado ●]  (–)  ⌃
────────────────────────────────────────────────────────────────────
Cantidad [ 1 ]   Mejora [ Ninguna ▾ ]   Notas [                    ]
                          +1 · +2 · +3
```

- Solo sale en armas, armaduras, escudos y munición **sin rareza**. Lo que ya es mágico no se mejora.
- Al elegir +1, el objeto pasa a llamarse «Espada larga +1» en toda la ficha: inventario, ataques, PDF y asistente.
- La mejora vale para toda la línea. Para tener una jabalina +1 y tres normales, son dos líneas.

## 4. Reglas

| Objeto | Efecto | Rareza de +1 / +2 / +3 |
| --- | --- | --- |
| Arma | Suma al ataque y al daño con ella | Infrecuente / rara / muy rara |
| Munición | Solo nombre y rareza en la ficha; en FoundryVTT, ataque y daño | Infrecuente / rara / muy rara |
| Escudo | Suma a la CA equipado | Infrecuente / rara / muy rara |
| Armadura | Suma a la CA equipada | Rara / muy rara / legendaria |

Ninguna pide sintonización. El valor en monedas no cambia: el de un objeto mágico lo pone la mesa.

## 5. Cómo se guarda

- `InventoryItem` gana `bonus?: 1 | 2 | 3`. Sin el campo, no hay mejora: las fichas de hoy no cambian y no hay que convertir nada.
- La operación `update` del inventario acepta `bonus` (0 la quita). La valida el servidor: solo 0 a 3 y solo en lo que se puede mejorar.
  También rehace `name`, que ya es una copia del nombre: el que tenía la línea, con « +N» al final.
- Una función pura, `withBonus(data, bonus)`, da los datos del objeto con la mejora (`bonuses`, salvo en la munición, y `rarity`). La usan todos los
  cálculos y vistas que hoy leen los datos del catálogo de una línea; así los ataques y la CA salen del mismo sitio que los demás objetos mágicos.
- Añadir otra vez un objeto normal no lo suma a una línea mejorada.

## 6. FoundryVTT

- `ExportItem` gana `bonus?`, opcional, sin cambiar la versión del formato.
- El módulo parte del objeto base, como ahora (la `Longsword` del compendio), y le pone el bonificador mágico
  (`system.magicalBonus`; en armaduras y escudos, `system.armor.magicalBonus`), la propiedad «mágico», la rareza y el nombre.
- La marca `source5e` sigue siendo la del objeto base: así conserva su animación y su automatización. CAT borra el
  bonificador al automatizar: el módulo lo vuelve a poner.
- Una versión antigua del módulo la importa como normal, sin avisar: hay que actualizar el módulo.

## 7. Qué hay que comprobar

- Ataque, daño y CA con y sin mejora, con el desglose; dos objetos iguales, uno mejorado y otro no.
- Que un objeto ya mágico o una poción rechacen la mejora aunque se pida directamente al servidor.
- Quitar la mejora devuelve el nombre, los números y la rareza.
- En «Roll2Go Pruebas»: importar, atacar con la espada +1 y su animación, reimportar con 0 cambios, y cambiar la mejora en Roll2Go y actualizar.
