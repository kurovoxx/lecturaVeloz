-- ============================================================
-- LECTURA VELOZ — Seed
-- Colegio demo, 18 cursos, metas de PPM, biblioteca de textos
-- (incluye refuerzo de R, rr, S y CH) y catálogo de medallas.
-- Idempotente: se puede ejecutar varias veces.
-- ============================================================

-- ------------------------------------------------------------
-- Colegio y cursos
-- ------------------------------------------------------------
insert into public.schools (id, name)
values ('00000000-0000-0000-0000-000000000001', 'Colegio Demo Lectura Veloz')
on conflict (id) do update set name = excluded.name;

insert into public.courses (school_id, grade, section)
select
  '00000000-0000-0000-0000-000000000001'::uuid,
  g,
  s
from generate_series(1, 6) as g
cross join unnest(array['A', 'B', 'C']) as s
on conflict (school_id, grade, section) do nothing;

insert into public.course_goals (course_id, target_ppm)
select
  c.id,
  case c.grade
    when 1 then 60
    when 2 then 90
    when 3 then 120
    when 4 then 130
    when 5 then 140
    when 6 then 150
  end
from public.courses c
where c.school_id = '00000000-0000-0000-0000-000000000001'
on conflict (course_id) do nothing;

-- ------------------------------------------------------------
-- Biblioteca de textos generales
-- ------------------------------------------------------------
insert into public.texts (id, title, body, grade, level, focus_tag)
values
  (
    '10000000-0000-0000-0000-000000000001',
    'El gato Tito',
    'Tito es un gato blanco. Tito toma leche. Luego Tito salta y juega con una pelota azul. Al final, Tito duerme en su cama suave.',
    1, 1, null
  ),
  (
    '10000000-0000-0000-0000-000000000002',
    'La pelota de Nino',
    'Nino tiene una pelota roja. La pelota rueda por el patio. Nino corre detrás de ella. Su perro también corre. Los dos juegan felices bajo el sol.',
    1, 1, null
  ),
  (
    '10000000-0000-0000-0000-000000000003',
    'Mi perro Ramón',
    'Ramón es mi perro. Ramón corre rápido por el parque. Le gusta roer ramas y rodar por el pasto. Cuando regresa, toma agua fresca y descansa a mi lado.',
    1, 1, 'R'
  ),
  (
    '10000000-0000-0000-0000-000000000004',
    'La luna y el mar',
    'Cada noche la luna mira el mar. El mar se pone plateado y las olas cantan despacio. Los peces duermen contentos. La luna cuida el sueño de todos.',
    2, 1, null
  ),
  (
    '10000000-0000-0000-0000-000000000005',
    'El sapo Sisi',
    'Sisi es un sapo pequeño. Salta sobre las sábanas de pasto y busca su sopa de insectos. Su sonrisa es seria, pero siempre saluda al sol.',
    2, 2, 'S'
  ),
  (
    '10000000-0000-0000-0000-000000000006',
    'Rita y el ratón',
    'Rita corre por el río. Un ratón la mira desde una rama. Rita le regala una rosquilla y el ratón roe contento. Juntos recorren el sendero hasta el rancho.',
    2, 2, 'R'
  ),
  (
    '10000000-0000-0000-0000-000000000007',
    'La tortuga viajera',
    'Una tortuga muy curiosa decidió cruzar el gran bosque. Caminó despacio, pero nunca se detuvo. En el camino conoció a un zorro veloz que le preguntó por qué viajaba sola. Ella sonrió y respondió que cada paso era una nueva aventura.',
    3, 2, null
  ),
  (
    '10000000-0000-0000-0000-000000000008',
    'El cohete de Luna',
    'Luna construyó un cohete con cajas de cartón y mucha imaginación. Contó hasta diez en voz alta, cerró los ojos y despegó hacia las estrellas. Allí descubrió que leer era como volar: cada palabra la llevaba más lejos.',
    3, 2, null
  ),
  (
    '10000000-0000-0000-0000-000000000009',
    'El perro de Rosa',
    'El perro de Rosa corre rápido por el parque. Rosa le tira una rama y el perro regresa con la rama en la boca. Después beben agua fresca y duermen tranquilos bajo el gran árbol.',
    3, 2, 'R'
  ),
  (
    '10000000-0000-0000-0000-000000000010',
    'El carro de Ramón',
    'Ramón arregla su carro rojo en el taller. Revisa las ruedas, el motor y el radiador. Cuando termina, recorre la carretera rumbo al río. El rugido del motor retumba entre las rocas.',
    3, 3, 'rr'
  ),
  (
    '10000000-0000-0000-0000-000000000011',
    'El chanchito Chicho',
    'Chicho es un chanchito muy chistoso. Choca con los charcos y chilla de alegría. Su amiga Chabela le lleva choclo y chocolate. Juntos comparten una tarde chevere en el campo.',
    3, 1, 'CH'
  ),
  (
    '10000000-0000-0000-0000-000000000012',
    'El río que cantaba',
    'Había un río que cantaba al amanecer. Los niños del pueblo se sentaban en la orilla para escucharlo. Un día el río dejó de cantar y todos aprendieron a cuidar el agua. Desde entonces, cada gota cuenta.',
    4, 2, 'R'
  ),
  (
    '10000000-0000-0000-0000-000000000013',
    'La sirena Sofía',
    'Sofía es una sirena que vive en una cueva de sal. Cada semana sale a saludar a los delfines y a recoger semillas de coral. Su canto suave serena el mar cuando hay tormenta.',
    4, 2, 'S'
  ),
  (
    '10000000-0000-0000-0000-000000000014',
    'El ferrocarril del valle',
    'El ferrocarril recorre el valle cargado de frutas. Rueda despacio entre cerros y cruza un río de agua clara. El maquinista Ramón saluda a los niños que corren detrás de los rieles.',
    4, 3, 'rr'
  ),
  (
    '10000000-0000-0000-0000-000000000015',
    'El zorro y la cereza',
    'Un zorro curioso encontró una cereza roja al borde del sendero. Quiso comerla, pero recordó que compartir era mejor. Llamó a sus amigos y repartieron las cerezas bajo un cerezo enorme.',
    4, 2, 'R'
  ),
  (
    '10000000-0000-0000-0000-000000000016',
    'Los guardianes del bosque',
    'Los guardianes del bosque conocen cada árbol por su nombre. Recorren los senderos al amanecer y anotan los cambios que observan en la naturaleza. Su misión es proteger el hogar de aves, insectos y animales.',
    5, 3, null
  ),
  (
    '10000000-0000-0000-0000-000000000017',
    'La rana Renata',
    'Renata vive en una laguna rodeada de juncos. Cada mañana salta de hoja en hoja y busca su desayuno. Cuando llueve, canta con sus amigas y celebra el agua que renueva la laguna.',
    5, 2, 'R'
  ),
  (
    '10000000-0000-0000-0000-000000000018',
    'El chef Charly',
    'Charly es un chef que prepara platos con productos del campo. Corta champiñones, cocina choclo y sirve una salsa de chirimoya. Su especialidad es el charquicán con mucho cariño.',
    5, 2, 'CH'
  ),
  (
    '10000000-0000-0000-0000-000000000019',
    'Rumbo a las estrellas',
    'Rocío y Rodrigo construyeron un refugio en la azotea para observar las estrellas. Cada noche registran sus descubrimientos en un cuaderno. Soñaban con viajar al espacio, pero primero querían entender el cielo desde su barrio.',
    5, 3, 'R'
  ),
  (
    '10000000-0000-0000-0000-000000000020',
    'El faro de la isla',
    'Durante generaciones, el faro de la isla guio a los pescadores en las noches de tormenta. Su luz constante representaba esperanza para quienes regresaban a casa. Hoy los niños visitan el faro y escuchan las historias del mar.',
    6, 3, null
  ),
  (
    '10000000-0000-0000-0000-000000000021',
    'La carrera del río',
    'El río desciende rápido desde la cordillera, arrastrando piedras y ramas. En su carrera forma remolinos y saltos que asombran a los visitantes. Al llegar al valle, se calma y riega los campos con generosidad.',
    6, 3, 'rr'
  ),
  (
    '10000000-0000-0000-0000-000000000022',
    'Santiago y su sonrisa',
    'Santiago camina por la plaza con su sombrero y su sonrisa. Saluda a la señora del kiosco y comparte semillas con las palomas. Su sencillez contagia a todos los vecinos del barrio.',
    6, 3, 'S'
  ),
  (
    '10000000-0000-0000-0000-000000000023',
    'El misterio del sótano',
    'En el sótano de la biblioteca apareció un libro sin título. Los estudiantes investigaron las pistas y descubrieron cartas antiguas. La aventura los llevó a comprender que cada lector puede escribir su propia historia.',
    6, 3, null
  ),
  (
    '10000000-0000-0000-0000-000000000024',
    'Chile, tierra de volcanes',
    'Chile es un país de volcanes, desiertos, bosques y glaciares. Sus paisajes cambian a lo largo de miles de kilómetros. Conocerlos invita a cuidar el territorio y a valorar la diversidad de sus habitantes.',
    6, 3, null
  )
on conflict (id) do nothing;

-- ------------------------------------------------------------
-- Catálogo de medallas
-- ------------------------------------------------------------
insert into public.badges (code, name, description, icon)
values
  ('bronze_reader', 'Lector de Bronce', 'Completa tus primeras 3 lecturas.', '🥉'),
  ('silver_reader', 'Lector de Plata', 'Completa 10 lecturas.', '🥈'),
  ('gold_reader', 'Lector de Oro', 'Completa 25 lecturas.', '🥇'),
  ('pause_master', 'Maestro de las Pausas', 'Lee respetando los signos de puntuación.', '⏸️'),
  ('fluency_star', 'Estrella de la Fluidez', 'Alcanza la meta de PPM de tu curso.', '⭐'),
  ('r_master', 'Domador de la R', 'Supera los errores frecuentes con la R.', '🦁'),
  ('streak_3', 'Racha de 3 días', 'Lee durante 3 días seguidos.', '🔥'),
  ('streak_7', 'Racha de 7 días', 'Lee durante 7 días seguidos.', '🚀')
on conflict (code) do nothing;
