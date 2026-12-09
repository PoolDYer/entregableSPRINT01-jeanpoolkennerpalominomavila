import { WorkerEnMemoria } from '../src/infra/worker-en-memoria';

describe('worker en memoria', () => {
  const crear = () => {
    const despacho = {
      despacharTrabajos: jest.fn().mockResolvedValue(undefined),
      reintentarTrabajo: jest.fn().mockResolvedValue(undefined),
    };
    const procesar = { procesar: jest.fn().mockResolvedValue(undefined) };
    return { worker: new WorkerEnMemoria(despacho as never, procesar as never), despacho, procesar };
  };

  afterEach(() => {
    delete process.env.SIFITUR_INLINE_WORKER;
    jest.useRealTimers();
    jest.restoreAllMocks();
  });

  it('no inicia el timer cuando el worker en memoria está desactivado', () => {
    const { worker } = crear();
    const intervalo = jest.spyOn(global, 'setInterval');
    worker.onApplicationBootstrap();
    worker.onModuleDestroy();
    expect(intervalo).not.toHaveBeenCalled();
  });

  it('inicia un ciclo inmediato y detiene el timer cuando está activado', async () => {
    jest.useFakeTimers();
    process.env.SIFITUR_INLINE_WORKER = 'true';
    const { worker, despacho } = crear();
    worker.onApplicationBootstrap();
    await Promise.resolve();
    expect(despacho.despacharTrabajos).toHaveBeenCalledTimes(1);
    worker.onModuleDestroy();
    expect(jest.getTimerCount()).toBe(0);
  });

  it('procesa trabajos y registra reintentos para errores de ambos tipos', async () => {
    const { worker, despacho, procesar } = crear();
    despacho.despacharTrabajos.mockImplementation(async (publicar: (id: string) => Promise<void>) => {
      await publicar('ok');
      await publicar('error');
      await publicar('otro-error');
    });
    procesar.procesar.mockImplementation(async (id: string) => {
      if (id === 'error') throw new Error('temporal');
      if (id === 'otro-error') throw 'fallo';
    });
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await (worker as any).ciclo();
    expect(procesar.procesar).toHaveBeenCalledTimes(3);
    expect(despacho.reintentarTrabajo).toHaveBeenNthCalledWith(1, 'error', expect.any(Error));
    expect(despacho.reintentarTrabajo).toHaveBeenNthCalledWith(2, 'otro-error', 'fallo');
    expect(error).toHaveBeenNthCalledWith(1, 'Tarea de demostración reintentable', 'temporal');
    expect(error).toHaveBeenNthCalledWith(2, 'Tarea de demostración reintentable', 'error');
  });

  it.each([new Error('sin conexión'), 'rechazado'])('captura errores del despacho: %s', async causa => {
    const { worker, despacho } = crear();
    despacho.despacharTrabajos.mockRejectedValue(causa);
    const error = jest.spyOn(console, 'error').mockImplementation(() => undefined);
    await (worker as any).ciclo();
    expect(error).toHaveBeenCalledWith(
      'No se pudo procesar el outbox de demostración',
      causa instanceof Error ? causa.message : 'error',
    );
  });

  it('evita ejecutar dos ciclos simultáneos', async () => {
    const { worker, despacho } = crear();
    let terminar!: () => void;
    despacho.despacharTrabajos.mockImplementationOnce(() => new Promise<void>(resolve => { terminar = resolve; }));
    const primero = (worker as any).ciclo();
    await Promise.resolve();
    await (worker as any).ciclo();
    expect(despacho.despacharTrabajos).toHaveBeenCalledTimes(1);
    terminar();
    await primero;
  });
});
