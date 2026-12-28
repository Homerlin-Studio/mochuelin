-- Mochuelín: los platos pueden ser anónimos durante la cena, pero al terminar siempre se ve de quién son.
-- Las jornadas que tenían «Nunca» pasan a «Sorpresa al final». Se puede ejecutar más de una vez.
update jornadas.jornada set autoria = 'final', rev = rev + 1 where autoria = 'secreto';
