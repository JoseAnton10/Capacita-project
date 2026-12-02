export function validarHorario(inicio, fin) {

    if (!inicio || !fin) return false;

    const fechaInicio = new Date(inicio).getTime();
    const fechaFin = new Date(fin).getTime();

    return (
        !Number.isNaN(fechaInicio) &&
        !Number.isNaN(fechaFin) &&
        fechaFin > fechaInicio
    );
}