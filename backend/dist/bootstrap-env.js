/**
 * Bootstrap environment variables before any other imports or native modules
 * (libuv, OpenMP, ONNX Runtime, Prisma Rust engine) initialize.
 *
 * This enforces strict native thread pool limits to keep total OS thread / process
 * count well below the CloudLinux LVE limit (120) on Hostinger.
 */
process.env.OMP_NUM_THREADS ??= '1';
process.env.UV_THREADPOOL_SIZE ??= '2';
export {};
