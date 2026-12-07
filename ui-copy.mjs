// Reviewed English and Simplified Chinese terminology for Serie's interface.
const rows = `
Tu entrenamiento	Your training	你的训练
Saltar al contenido	Skip to content	跳到主要内容
Serie, ir a Hoy	Serie, go to Today	Serie，前往今天
Navegación principal	Main navigation	主导航
Almacenamiento del teléfono no disponible	Device storage unavailable	无法使用设备存储
Guardado en el teléfono	Saved on this device	已保存到此设备
Guardado en el teléfono · pendiente de sincronizar	Saved on this device · sync pending	已保存到此设备，等待同步
Revisar sincronización	Check sync	检查同步
Sincronizado	Synced	已同步
Cuenta de {name}	Account for {name}	{name} 的账户
Cuenta de Google	Google account	Google 账户
Usa Google para sincronizar tus entrenamientos entre dispositivos.	Sign in with Google to sync your workouts across devices.	使用 Google 登录，即可在不同设备间同步训练记录。
Los registros del modo local quedan en este navegador.	Local-mode records stay in this browser.	本地模式的记录只保存在当前浏览器。
Copiar registros locales	Copy local records	复制本地记录
Registros copiados a tu cuenta.	Records copied to your account.	记录已复制到你的账户。
Tus registros ya están en la cuenta.	These records are already in your account.	这些记录已在你的账户中。
Cerraste tu sesión de Google.	You signed out of Google.	你已退出 Google 登录。
Cerraste la ventana de Google. Puedes intentarlo de nuevo.	You closed the Google sign-in window. You can try again.	你关闭了 Google 登录窗口，可以重试。
El navegador bloqueó la ventana de Google. Permite las ventanas emergentes e inténtalo de nuevo.	Your browser blocked Google sign-in. Allow pop-ups and try again.	浏览器阻止了 Google 登录窗口。请允许弹出窗口后重试。
Conéctate a internet para entrar con Google.	Connect to the internet to sign in with Google.	请联网后使用 Google 登录。
Conéctate a internet y vuelve a cargar para entrar con Google.	Connect to the internet and reload to sign in with Google.	请联网并刷新页面，再使用 Google 登录。
Google todavía no está habilitado para esta app.	Google sign-in is not enabled for this app yet.	此应用暂未启用 Google 登录。
Esta dirección aún debe autorizarse en Firebase.	This site still needs to be authorized in Firebase.	此网站还未在 Firebase 中获得授权。
No se pudo abrir Google. Inténtalo de nuevo con conexión.	Could not open Google sign-in. Check your connection and try again.	无法打开 Google 登录。请检查网络后重试。
Semana actual	Current week	本周
Tu semana	Your week	你的本周安排
Frecuencia inicial según tus días disponibles.	Your starting schedule follows your available days.	初始训练频率根据你可训练的日期安排。
Ritmo habitual: {days} por semana	Usual frequency: {days} per week	通常每周训练 {days}
{done} de {target} días de gimnasio	{done} of {target} gym days	健身房训练 {done}/{target} 天
{done} de {target} días de gimnasio registrados	{done} of {target} gym days logged	已记录 {done}/{target} 天健身房训练
{n} día	{n} day	{n} 天
{n} días	{n} days	{n} 天
{n} serie	{n} set	{n} 组
{n} series	{n} sets	{n} 组
{n} series de trabajo	{n} working sets	{n} 组正式训练
{n} ejercicio	{n} exercise	{n} 个动作
{n} ejercicios	{n} exercises	{n} 个动作
{n} corrida	{n} run	跑步 {n} 次
{n} corridas	{n} runs	跑步 {n} 次
{n} sesión	{n} workout	{n} 次训练
{n} sesiones	{n} workouts	{n} 次训练
{n} sesión de otros deportes	{n} other sports session	其他运动 {n} 次
{n} sesiones de otros deportes	{n} other sports sessions	其他运动 {n} 次
{n} serie directa	{n} primary set	主要训练 {n} 组
{n} series directas	{n} primary sets	主要训练 {n} 组
{n} serie secundaria	{n} secondary set	辅助训练 {n} 组
{n} series secundarias	{n} secondary sets	辅助训练 {n} 组
{n} repetición	{n} rep	{n} 次
{n} repeticiones	{n} reps	{n} 次
{n} puntos	{n} points	{n} 分
{sets} en la sesión actual	{sets} in this workout	本次训练已记录 {sets}
{n} min previstos	{n} min planned	预计 {n} 分钟
{minutes} min {seconds} s	{minutes} min {seconds} sec	{minutes} 分 {seconds} 秒
Cardio opcional	Optional cardio	可选有氧
Tu próxima sesión es el {date}.	Your next workout is on {date}.	你的下次训练在 {date}。
Elige tus días disponibles o registra una sesión libre.	Choose your available days or log a free workout.	选择可训练的日期，或记录一次自由训练。
Entrenamiento de hoy	Today's workout	今日训练
Para hoy, Serie sugiere una sesión más ligera.	Serie suggests a lighter workout today.	Serie 建议今天降低训练强度。
Estado de hoy registrado.	Today's check-in is logged.	今日恢复状态已记录。
Registra cómo dormiste, comiste y cómo te sientes.	Log your sleep, food and how you feel.	记录睡眠、饮食和身体感受。
Dormiste menos de lo habitual	You slept less than usual	睡眠比平时少
Comiste menos de lo habitual	You ate less than usual	进食比平时少
Registraste una actividad exigente recientemente	You logged a hard activity recently	近期记录过高强度运动
Reportaste poca energía	You reported low energy	你报告精力不足
Reportaste cansancio muscular marcado	You reported substantial muscle fatigue	你报告肌肉明显疲劳
Descanso	Rest day	休息日
Fecha próxima	Upcoming day	未来日期
Sin actividad registrada	No activity logged	暂无运动记录
Sin visita registrada	No gym visit logged	暂无健身房训练记录
Entrenamiento registrado	Workout logged	已记录训练
Entrenamiento de fuerza	Strength training	力量训练
Sesión programada	Workout scheduled	已安排训练
Sesión ajustada por ti.	Workout customized by you.	这次训练由你自行调整。
{factor}. El plan propone menos series para esta sesión.	{factor}. The plan suggests fewer sets for this workout.	{factor}。本次计划建议减少组数。
El plan da espacio a tus grupos prioritarios.	The plan makes room for your priority muscle groups.	计划优先安排你重点训练的肌群。
El plan reparte los grupos según tus series registradas y los días disponibles.	The plan balances muscle groups using your logged sets and available days.	计划根据已记录的组数和可训练的日期分配各肌群的训练量。
Las series de esta visita están en el historial.	The sets for this visit are in your history.	这次训练的组数可以在训练记录中查看。
Próximo entrenamiento el {date}.	Next workout on {date}.	下次训练在 {date}。
Programa ejercicios para este día desde el plan.	Schedule exercises for this day in your plan.	你可以在计划中为这一天安排训练动作。
Ver historial	View history	查看训练记录
Editar o mover	Edit or reschedule	编辑或改期
Planear este día	Plan this day	安排这一天
Editar sesión del plan	Edit planned workout	编辑计划中的训练
Nombre	Name	名称
Marcar descanso	Mark as rest day	标记为休息日
Día marcado como descanso.	Marked as a rest day.	已标记为休息日。
Ajustar el plan	Adjust your plan	调整训练计划
Objetivo	Goal	目标
Minutos por sesión	Minutes per workout	每次训练时长（分钟）
Unidad de carga	Weight unit	负重单位
Kilogramos	Kilograms	公斤
Libras	Pounds	磅
Días habituales disponibles	Usual available days	平时可训练的日期
Ajustar la frecuencia con mi asistencia reciente	Adjust frequency based on my recent visits	按近期到健身房的次数调整训练频率
Disponibilidad de esta semana	This week's availability	本周可训练的日期
Usar un horario distinto esta semana	Use a different schedule this week	本周使用不同的训练安排
Equipo disponible	Available equipment	可用器械
Músculos prioritarios	Priority muscle groups	重点肌群
Tipo de cardio	Cardio type	有氧运动类型
Prioridad atlética	Athletic focus	运动能力侧重点
Fuerza	Strength	力量
Potencia	Power	爆发力
Acondicionamiento	Conditioning	体能
Actualizar plan	Update plan	更新计划
Actividad de la semana	This week's activity	本周运动
Corridas	Runs	跑步次数
Corridas habituales	Usual runs	平时的跑步次数
Corridas indicadas en la encuesta	Runs reported in the questionnaire	问卷填写的跑步次数
Kilometraje de referencia semanal	Reference weekly distance	每周参考跑量
Otros deportes	Other sports	其他运动
Carga con esfuerzo registrado	Training load with logged effort	根据已记录的主观强度计算的训练负荷
Completar encuesta inicial	Complete setup questionnaire	填写初始问卷
Prioridad actual: {focus}.	Current focus: {focus}.	当前侧重点：{focus}。
Reparte el trabajo y progresa en los grupos que quieres desarrollar.	Distribute your training and progress in the muscle groups you want to build.	分配训练量，逐步提高你想发展的肌群的训练水平。
Combina sesiones de fuerza y bloques de resistencia.	Combine strength workouts and endurance training.	结合力量训练和耐力训练。
Prioriza fuerza, potencia o acondicionamiento.	Prioritize strength, power or conditioning.	重点发展力量、爆发力或体能。
Organiza el trabajo de fuerza y la actividad aeróbica de la semana.	Organize your weekly strength and aerobic training.	安排每周的力量训练和有氧运动。
Da continuidad al entrenamiento de fuerza y al progreso por ejercicio.	Build consistency in strength training and progress on each exercise.	保持力量训练的规律性，并逐步提高各个动作的训练水平。
Vista muscular	Muscle view	肌肉图视图
Periodo del mapa muscular	Muscle map period	肌肉图时间范围
Trabajo directo	Primary muscles	主要发力
Trabajo secundario	Secondary muscles	辅助发力
Previsto para el {date}.	Planned for {date}.	计划安排在 {date}。
Descanso. La próxima sesión es el {date}.	Rest day. Your next workout is on {date}.	休息日。下次训练在 {date}。
Elige un día en el plan para programar una sesión.	Choose a day in the plan to schedule a workout.	在计划中选择一天来安排训练。
Toca un músculo para ver sus ejercicios y series.	Tap a muscle to see its exercises and sets.	点按肌群即可查看对应的动作和组数。
Las series de trabajo registradas aparecerán en el mapa.	Logged working sets will appear on the map.	记录正式训练组后，相关肌群会在图中显示。
Sin trabajo previsto para esta zona.	No training planned for this area.	这个部位暂无训练安排。
Sin series de trabajo registradas en este periodo.	No working sets logged in this period.	这个时间范围内暂无正式训练组记录。
Músculo: Pecho	Chest	胸肌
Músculo: Hombros	Shoulders	肩部
Músculo: Bíceps	Biceps	肱二头肌
Músculo: Tríceps	Triceps	肱三头肌
Músculo: Antebrazos	Forearms	前臂
Músculo: Abdominales	Abdominals	腹肌
Músculo: Oblicuos	Obliques	腹斜肌
Músculo: Cuádriceps	Quadriceps	股四头肌
Músculo: Aductores	Adductors	内收肌群
Músculo: Abductores	Abductors	外展肌群
Músculo: Pantorrillas	Calves	小腿肌群
Músculo: Trapecios	Trapezius	斜方肌
Músculo: Espalda	Back muscles	背部肌群
Músculo: Zona lumbar	Lower back	下背部
Músculo: Glúteos	Glutes	臀肌
Músculo: Isquiotibiales	Hamstrings	腘绳肌群
Cómo se calcula tu plan	How your plan is calculated	训练计划如何计算
Tu frecuencia.	Frequency.	训练频率。
Qué toca entrenar.	Training focus.	训练部位。
Progresión por ejercicio.	Progression by exercise.	单个动作的进阶。
Carga y recuperación.	Training load and recovery.	训练负荷与恢复。
Tu progreso.	Your progress.	训练进度。
Tu encuesta inicia el plan. Serie cuenta cada fecha de gimnasio una vez y las corridas por separado. Con dos a cuatro semanas completas, la mediana de visitas ajusta tu plan dentro de los días que indiques.	Your questionnaire sets the starting plan. Serie counts each gym date once and tracks runs separately. After two to four full weeks, the median visits guide the plan within your available days.	问卷用于制定初始计划。同一天多次去健身房只计一天，跑步单独统计。有两到四个完整周的记录后，Serie 会根据每周健身天数的中位数，在你可训练的日期内调整计划。
El plan considera tu objetivo, equipo, tiempo y músculos prioritarios. El mapa marca en rojo el trabajo registrado y en verde el programado.	The plan considers your goal, equipment, time and priority muscles. Red marks logged work and green marks planned work.	计划会考虑你的目标、器械、可用时间和重点肌群。红色表示已记录的训练，绿色表示计划中的训练。
Si llegas al máximo de repeticiones en todas las series de dos sesiones comparables y te quedan dos o más repeticiones en reserva al final, Serie sugiere el incremento elegido.	If all sets reach the top of the rep range in two comparable workouts and at least two reps remain in reserve at the end, Serie suggests your chosen increase.	如果两次可比较的训练中，每组都达到次数上限，且最后一组还能再做至少两次，Serie 会建议按你设定的幅度加重。
Serie multiplica los minutos por el esfuerzo que indiques. El sueño, la energía, el cansancio y la alimentación pueden reducir las series de hoy.	Serie multiplies the minutes by your reported effort. Sleep, energy, fatigue and food can reduce today's set count.	Serie 将训练分钟数乘以你填写的主观强度。睡眠、精力、疲劳和饮食状况会影响今天建议的组数。
Las visitas se comparan con una meta que sigue tu agenda actual. El avance de una sesión usa las series de trabajo y los objetivos guardados en esa sesión.	Gym visits are tracked against a target based on your current schedule. Workout completion uses working sets and the targets saved with that workout.	健身房训练天数与按当前安排计算的目标对比。单次训练进度按正式训练组和该次训练保存的目标计算。
Los rangos, incrementos y umbrales son puntos de partida ajustables. Puedes editar las sesiones antes de entrenar.	Rep ranges, increments and thresholds are adjustable starting points. You can edit workouts before training.	次数范围、加重幅度和判断阈值均可调整。你可以在训练前编辑训练内容。
Estudio sobre la progresión	Study on progression	训练进阶研究
Guía del ACSM	ACSM guidelines	美国运动医学会指南
Esfuerzo por sesión	Session effort	单次训练主观强度
Ejercicios frecuentes	Frequent exercises	常练动作
Elegir ejercicios frecuentes	Choose frequent exercises	选择常练动作
Elige los ejercicios que quieres ver primero en Hoy.	Choose the exercises you want at the top of Today.	选择你希望优先显示在“今天”页面的动作。
Usar lista automática	Use automatic list	使用自动列表
Finaliza la sesión anterior para registrar series de hoy.	Finish your previous workout to log today's sets.	请先结束上一场训练，再记录今天的训练组。
Sentadilla dividida con apoyo en Smith	Supported Smith machine split squat	扶稳后做史密斯机分腿蹲
Detalle de la semana	Weekly breakdown	本周明细
Detalle del mes	Monthly breakdown	本月明细
Cerrar detalle	Close breakdown	关闭明细
Del {start} al {end}	{start} to {end}	{start}至{end}
Ejercicios principales	Main exercises	主要训练动作
Series de la sesión	Workout sets	本次训练组数
Sin meta de series	No set target	未设组数目标
{done} de {target} series	{done} of {target} sets	已完成 {done}/{target} 组
Sin series de trabajo registradas	No working sets logged	暂无正式训练组记录
Pendiente	Pending	待完成
Esta sesión todavía no tiene ejercicios.	This workout has no exercises yet.	本次训练还未添加动作。
Carga máxima por día	Highest daily working weight	每日最高训练负重
Cada punto muestra la serie de trabajo con mayor carga del día. Compara también sus repeticiones.	Each point shows the heaviest working set of the day. Compare its reps too.	每个点代表当天负重最高的一组正式训练。比较时也请参考该组的次数。
Registra una serie de trabajo para ver tu progreso en este ejercicio.	Log a working set to see your progress on this exercise.	记录一组正式训练，即可查看这个动作的训练进度。
Agrega ejercicios a una rutina o registra una serie para ver su progreso.	Add exercises to a routine or log a set to track their progress.	把动作添加到训练方案，或记录一组训练来查看进度。
Ver rutina	View routine	查看训练方案
Iniciar sesión de rutina	Start this workout	开始这次训练
Guarda una sesión como rutina para repetirla con sus ejercicios y rangos.	Save a workout as a routine to reuse its exercises and rep ranges.	把完成的训练保存为方案，今后可以复用其中的动作和次数范围。
Editar rutina	Edit routine	编辑训练方案
Guardar rutina	Save routine	保存训练方案
Guardar como rutina	Save as routine	另存为训练方案
Nombre de la rutina	Routine name	训练方案名称
Eliminar rutina	Delete routine	删除训练方案
Eliminar actividad	Delete activity	删除运动记录
Editar actividad	Edit activity	编辑运动记录
Eliminados	Deleted items	已删除项目
Restaurar	Restore	恢复
Puedes recuperar este registro desde Eliminados.	You can restore this item from Deleted items.	你可以在“已删除项目”中恢复这条记录。
No hay rutinas ni actividades eliminadas.	There are no deleted routines or activities.	没有已删除的训练方案或运动记录。
Registro restaurado.	Item restored.	记录已恢复。
Importar rutinas	Import routines	导入训练方案
Importar rutinas a mi cuenta	Import routines into my account	将训练方案导入我的账户
Datos de rutinas en JSON	Routine data in JSON	JSON 格式的训练方案
Guardar en mi cuenta	Save to my account	保存到我的账户
Tu cuenta debe estar sincronizada.	Your account needs to be synced.	请先同步你的账户。
Entra con Google y espera a que tu cuenta se sincronice para importar tus rutinas.	Sign in with Google and wait for your account to sync before importing routines.	请使用 Google 登录，等待账户同步后再导入训练方案。
El texto debe ser JSON válido.	Enter valid JSON.	请输入有效的 JSON。
Incluye de una a diez rutinas y, si lo deseas, un objetivo válido.	Include one to ten routines and an optional valid goal.	请提供一到十个训练方案，也可填写有效的训练目标。
Cada rutina necesita un nombre nuevo y al menos un ejercicio.	Each routine needs a unique name and at least one exercise.	每个训练方案都需要一个未使用的名称以及至少一个动作。
Revisa el ejercicio {id} y sus series y repeticiones.	Check exercise {id} and its set and rep targets.	请检查动作 {id} 及其组数和次数设置。
Carrera	Running	跑步
Registrar corrida	Log a run	记录跑步
Guardar corrida	Save run	保存跑步记录
Corridas de la semana	This week's runs	本周跑步次数
Corridas objetivo por semana	Target runs per week	每周目标跑步次数
Editar meta de corridas	Edit running goal	编辑跑步目标
Actividad	Activity	运动
Registrar actividad	Log activity	记录运动
Actividad registrada.	Activity logged.	运动已记录。
Distancia (km)	Distance (km)	距离（公里）
Minutos	Minutes	分钟
Segundos	Seconds	秒
Lo hice en el gimnasio	I did this at the gym	我在健身房完成了这项运动
Realizado en gimnasio	At the gym	在健身房完成
Realizado fuera del gimnasio	Outside the gym	在健身房以外完成
Ingresa una duración de entre 1 segundo y 600 minutos.	Enter a duration between 1 second and 600 minutes.	请输入 1 秒到 600 分钟之间的时长。
Esta actividad ya está en tu historial.	This activity is already in your history.	这项运动已经在你的记录中。
Esta actividad ya no está disponible.	This activity is no longer available.	这项运动记录已不可用。
Esta actividad está en Eliminados. Puedes restaurarla desde el historial.	This activity is in Deleted items. You can restore it from History.	这项运动在“已删除项目”中，可从“训练记录”恢复。
La actividad tiene una fecha posterior a hoy.	The activity date is after today.	运动日期晚于今天。
Revisa la fecha.	Check the date.	请检查日期。
Esfuerzo de la sesión	Session effort	本次运动的主观强度
esfuerzo {n}/10	effort {n}/10	主观强度 {n}/10
muy suave	very easy	很轻松
máximo	maximum	极限
Cómo te sientes hoy	How you feel today	今天感觉如何
Estas respuestas son opcionales. Si registras señales de poca recuperación, Serie puede sugerirte menos trabajo hoy.	These answers are optional. If you report poor recovery, Serie may suggest less work today.	以下问题可以不填。如果你报告恢复不足，Serie 可能会建议减少今天的训练量。
Sueño	Sleep	睡眠
Dormí como siempre	I slept as usual	和往常一样
Dormí menos de lo habitual	I slept less than usual	比平时睡得少
Alimentación	Food intake	饮食
Comí como siempre	I ate as usual	和往常一样
Comí menos de lo habitual	I ate less than usual	比平时吃得少
Energía	Energy	精力
Cansancio muscular	Muscle fatigue	肌肉疲劳
Sin registrar	Not logged	未记录
Muy baja	Very low	很低
Baja	Low	较低
Normal	Normal	正常
Buena	Good	较好
Muy buena	Very good	很好
Sin cansancio marcado	No notable fatigue	没有明显疲劳
Moderado	Moderate	中等
Marcado	High	明显
Guardar recuperación	Save recovery check-in	保存恢复状态
Registrar	Log	记录
Sesión	Workout	训练
Abre una sesión desde Hoy para empezar.	Open a workout from Today to get started.	在“今天”页面打开一场训练即可开始。
Ir a Hoy	Go to Today	前往今天
Agrega un ejercicio para registrar tu primera serie.	Add an exercise to log your first set.	添加动作后即可记录第一组。
Agregar ejercicio	Add exercise	添加动作
Ejercicio	Exercise	动作
Ejercicios	Exercises	训练动作
Todos los ejercicios	All exercises	全部动作
Tu historial aparecerá al registrar un entrenamiento.	Your history will appear after you log a workout.	记录训练后，这里会显示训练记录。
Subir ejercicio	Move exercise up	上移动作
Bajar ejercicio	Move exercise down	下移动作
Última vez: {set}	Last time: {set}	上次训练：{set}
Meta inicial: {set}	Starting target: {set}	初始目标：{set}
peso por mancuerna	weight per dumbbell	每只哑铃的重量
carga añadida	added weight	额外负重
Editar objetivo	Edit target	编辑目标
Objetivo del ejercicio	Exercise target	动作目标
Repeticiones mínimas	Minimum reps	最少次数
Repeticiones máximas	Maximum reps	最多次数
Series de trabajo	Working sets	正式训练组
Incremento ({unit})	Weight increment ({unit})	加重幅度（{unit}）
El máximo debe ser igual o mayor al mínimo.	The maximum must be at least the minimum.	最大次数不能小于最小次数。
La sesión de hoy tiene un ajuste de recuperación.	Today's workout has been adjusted for recovery.	今天的训练已按恢复状态调整。
Mantén la carga hoy	Keep today's working weight	今天保持当前负重
Puedes marcar las repeticiones en reserva para orientar la próxima progresión.	Log your reps in reserve to guide future progression.	可以记录剩余次数，为下次调整负重提供参考。
Repite la carga y vuelve a evaluar con la siguiente sesión comparable.	Use the same weight and reassess after the next comparable workout.	先保持当前负重，在下一次可比较的训练后重新评估。
Reps	Reps	次数
Serie	Set	组
Tipo de serie	Set type	组别
Trabajo	Working set	正式训练组
Calentamiento	Warm-up	热身组
Calentamiento registrado.	Warm-up logged.	热身组已记录。
Registrar serie	Log set	记录一组
Repeticiones en reserva	Reps in reserve	剩余次数
{n} en reserva	{n} reps in reserve	还能再做 {n} 次
5 o más	5 or more	5 次或以上
Indica cuántas repeticiones más calculas que podías hacer con buena técnica.	Estimate how many more reps you could have done with good form.	估计在保持动作标准的情况下，你还能再做几次。
Quitar serie	Remove set	移除本组
Serie quitada.	Set removed.	本组已移除。
Finalizar	Finish	结束
Finalizar entrenamiento	Finish workout	结束训练
Finalizar sesión	End workout	完成训练
Repetir sesión	Repeat workout	重复这次训练
Puedes agregar el esfuerzo general para que Serie considere el desgaste de esta sesión al armar el plan.	Log your overall effort so Serie can account for this workout when planning your next sessions.	填写本次训练的整体主观强度，Serie 会在安排后续训练时考虑这次的消耗。
Finaliza la sesión antes de eliminarla.	Finish the workout before deleting it.	请先结束训练再删除。
Tienes una sesión en curso. Puedes continuarla aquí.	You have a workout in progress. You can resume it here.	你有一场训练正在进行，可以在这里继续。
La sesión llegó al máximo de ejercicios.	This workout has reached the exercise limit.	本次训练中的动作数量已达上限。
Selecciona al menos un día habitual y un tipo de equipo.	Select at least one usual day and one equipment type.	请至少选择一个平时可训练的日期和一种器械。
Escribe un nombre y añade al menos un ejercicio.	Enter a name and add at least one exercise.	请输入名称并至少添加一个动作。
Escribe un nombre.	Enter a name.	请输入名称。
Elige un día que todavía no tenga una visita registrada.	Choose a day with no gym visit logged yet.	请选择还没有健身房训练记录的一天。
Strava y Garmin	Strava and Garmin	Strava 与 Garmin
Abre un archivo TCX o GPX y revisa la actividad antes de guardarla.	Open a TCX or GPX file and review the activity before saving it.	打开 TCX 或 GPX 文件，核对运动信息后再保存。
Origen	Source	来源
Archivo de actividad	Activity file	运动文件
Serie guarda el resumen sin el recorrido GPS.	Serie saves the activity summary without the GPS route.	Serie 仅保存运动摘要，不保留 GPS 路线。
Revisar archivo	Review file	检查文件
Revisar actividad importada	Review imported activity	核对导入的运动
El archivo debe contener una sola actividad con hora de inicio y fin.	The file must contain one activity with a start and end time.	文件必须只含一项运动，并包含开始和结束时间。
El archivo debe incluir la fecha y la duración del entrenamiento.	The file must include the workout date and duration.	文件必须包含运动日期和持续时间。
El archivo supera los 15 MB. Exporta una sola actividad.	The file exceeds 15 MB. Export a single activity.	文件超过 15 MB，请只导出一项运动。
Exporta una sola actividad por archivo.	Export one activity per file.	每个文件只能导出一项运动。
El prototipo admite actividades de hasta 600 minutos.	Activities can be up to 600 minutes long.	支持记录最长 600 分钟的运动。
La distancia del archivo supera el rango del prototipo.	The distance in this file is outside the supported range.	文件中的距离超过支持的范围。
Selecciona un archivo de actividad TCX o GPX válido.	Choose a valid TCX or GPX activity file.	请选择有效的 TCX 或 GPX 运动文件。
Preparar para Strava	Prepare for Strava	准备分享到 Strava
Revisa el texto de tu entrenamiento antes de compartirlo.	Review the text of your workout before sharing.	分享前请核对训练摘要。
Incluir peso y repeticiones	Include weight and reps	包含负重和次数
Resumen para compartir	Summary to share	分享摘要
Copiar resumen	Copy summary	复制摘要
Resumen copiado.	Summary copied.	摘要已复制。
Puedes copiar el texto seleccionado.	You can copy the selected text.	你可以复制已选中的文字。
Abrir Strava	Open Strava	打开 Strava
Sincronizar con Garmin	Sync with Garmin	与 Garmin 同步
Puedes importar una actividad con un archivo TCX o GPX de Garmin Connect.	You can import an activity from a Garmin Connect TCX or GPX file.	你可以使用 Garmin Connect 的 TCX 或 GPX 文件导入运动。
Empezar con Garmin	Get started with Garmin	开始使用 Garmin
Conexión por cuenta	Account connection	连接账户
Atrás	Back	返回
1. Abre tu actividad en Garmin	1. Open your activity in Garmin	1. 在 Garmin 中打开运动记录
En Garmin Connect, entra en Actividades, abre Todas las actividades y elige la corrida o actividad que quieres traer.	In Garmin Connect, open Activities, then All Activities, and choose the run or activity to import.	在 Garmin Connect 中，依次打开“活动”和“所有活动”，然后选择要导入的跑步或其他运动。
Abrir Garmin Connect	Open Garmin Connect	打开 Garmin Connect
Ya veo mi actividad	I found my activity	我找到了运动记录
2. Exporta el archivo	2. Export the file	2. 导出文件
Abre el engranaje de esa actividad y selecciona Exportar a TCX. También puedes exportar a GPX.	Open the activity's gear menu and choose Export to TCX. GPX export also works.	打开该运动的齿轮菜单，选择“导出为 TCX”。也可以导出为 GPX。
Ya tengo el archivo	I have the file	我已拿到文件
Garmin Personal permite consultar tus actividades cuando Serie ejecuta la sincronización. Para activarlo hace falta una clave del titular y un servidor privado.	Garmin Personal lets Serie retrieve your activities when you sync. Setup requires the account owner's key and a private server.	与 Garmin Personal 同步时，Serie 可以读取你的运动记录。启用连接需要账户所有者的密钥和私有服务器。
En Garmin Connect Web, abre Clave de API personal.	In Garmin Connect Web, open Personal API Key.	在 Garmin Connect 网页版中，打开“个人 API 密钥”。
Revisa las condiciones, elige el vencimiento y crea la clave. Garmin la muestra una sola vez.	Review the terms, choose an expiry and create the key. Garmin shows it only once.	阅读条款，选择有效期并创建密钥。Garmin 只会显示密钥一次。
Guarda la clave en el gestor de secretos del servidor de Serie. No va en el navegador ni en el chat.	Save the key in the Serie server's secret manager. Keep it out of the browser and chat.	将密钥保存到 Serie 服务器的密钥管理器中。请勿在浏览器或聊天中输入密钥。
Una vez habilitada la conexión, consulta tus actividades y revisa lo que quieres importar.	Once the connection is enabled, retrieve your activities and review which ones to import.	连接启用后，可以读取运动记录，再选择要导入的项目。
Abrir Clave de API personal	Open Personal API Key settings	打开个人 API 密钥设置
Consultar Garmin ahora	Check Garmin now	立即查看 Garmin 记录
Entra con Google para consultar la conexión de Garmin.	Sign in with Google to check your Garmin connection.	请使用 Google 登录后查看 Garmin 连接。
La conexión de Garmin aún no está autorizada para esta cuenta.	The Garmin connection has not been authorized for this account yet.	此账户尚未获得 Garmin 连接授权。
La consulta a Garmin no está disponible. Puedes importar TCX o GPX.	Garmin lookup is unavailable. You can still import a TCX or GPX file.	暂时无法读取 Garmin 数据。你仍可导入 TCX 或 GPX 文件。
No hay actividades nuevas de Garmin.	No new Garmin activities.	Garmin 没有新的运动记录。
Actividades de Garmin	Garmin activities	Garmin 运动记录
Guardar actividades	Save activities	保存运动记录
Selecciona al menos una actividad.	Select at least one activity.	请至少选择一项运动。
Vuelve a consultar Garmin con esta cuenta.	Check Garmin again with this account.	请用此账户重新读取 Garmin 记录。
`.trim();

export const UI_COPY = Object.fromEntries(rows.split('\n').map(row => {
  const [key, en, chinese] = row.split('\t');
  return [key, { en, 'zh-Hans': chinese }];
}));
