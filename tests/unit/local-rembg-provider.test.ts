import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";

const spawnMock = vi.fn();
const writeFileMock = vi.fn();
const readFileMock = vi.fn();
const unlinkMock = vi.fn();
const mkdtempMock = vi.fn();

vi.mock("node:child_process", () => ({ spawn: spawnMock }));
vi.mock("node:fs/promises", () => ({
  mkdtemp: mkdtempMock,
  writeFile: writeFileMock,
  readFile: readFileMock,
  unlink: unlinkMock,
}));

function fakeProcess(exitCode: number, stderr = "") {
  const child = new EventEmitter() as EventEmitter & { stderr: EventEmitter };
  child.stderr = new EventEmitter();
  queueMicrotask(() => {
    if (stderr) child.stderr.emit("data", Buffer.from(stderr));
    child.emit("close", exitCode);
  });
  return child;
}

describe("LocalRembgProvider", () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it("runs rembg with a pinned model and returns a PNG", async () => {
    const { LocalRembgProvider } = await import("../../src/providers/local-rembg-provider.ts");
    mkdtempMock.mockResolvedValue("/tmp/rembg-x");
    writeFileMock.mockResolvedValue(undefined);
    readFileMock.mockResolvedValue(Buffer.from("png"));
    unlinkMock.mockResolvedValue(undefined);
    spawnMock.mockImplementation(() => fakeProcess(0));

    const provider = new LocalRembgProvider({
      pythonPath: "C:/venv/Scripts/python.exe",
      scriptPath: "C:/proj/scripts/rembg-cutout.py",
      model: "u2net",
    });
    const png = await provider.removeBackground(Buffer.from("jpg"));

    expect(png.equals(Buffer.from("png"))).toBe(true);
    expect(spawnMock).toHaveBeenCalledTimes(1);
    const [command, args] = spawnMock.mock.calls[0];
    expect(command).toBe("C:/venv/Scripts/python.exe");
    expect(args[0]).toBe("C:/proj/scripts/rembg-cutout.py");
    expect(args[1]).toBe("u2net");
    expect(spawnMock.mock.calls[0][2]).toMatchObject({ windowsHide: true });
  });

  it("includes stderr when rembg exits non-zero", async () => {
    const { LocalRembgProvider } = await import("../../src/providers/local-rembg-provider.ts");
    mkdtempMock.mockResolvedValue("/tmp/rembg-x");
    writeFileMock.mockResolvedValue(undefined);
    unlinkMock.mockResolvedValue(undefined);
    spawnMock.mockImplementation(() => fakeProcess(1, "onnx failed"));

    const provider = new LocalRembgProvider({
      pythonPath: "python",
      scriptPath: "scripts/rembg-cutout.py",
      model: "u2net",
    });
    await expect(provider.removeBackground(Buffer.from("jpg"))).rejects.toThrow(/onnx failed/);
  });
});
