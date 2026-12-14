import { afterEach, describe, expect, it, vi } from "vitest";
import { createCameraManager } from "./cameraManager";

function cameraFixture(syncEndedOnStop = false) {
  let ended: (() => void) | null = null;
  const track = {
    readyState: "live",
    addEventListener: vi.fn((kind: string, cb: () => void) => { if (kind === "ended") ended = cb; }),
    stop: vi.fn(() => { if (syncEndedOnStop) ended?.(); }),
  };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track] };
  const video = {
    srcObject: null,
    muted: false,
    setAttribute: vi.fn(),
    play: vi.fn(async () => undefined),
  };
  vi.stubGlobal("document", { createElement: (tag: string) => { if (tag !== "video") throw new Error("unexpected element"); return video; } });
  vi.stubGlobal("navigator", { mediaDevices: { getUserMedia: vi.fn(async () => stream) } });
  return { track, stream, video, endUnexpectedly: () => ended?.() };
}

afterEach(() => vi.unstubAllGlobals());

describe("相機停止與 ended 事件順序", () => {
  it("主動停止時，即使瀏覽器先同步送 ended，也不誤報意外中斷", async () => {
    const { endUnexpectedly } = cameraFixture(true);
    const cam = createCameraManager();
    const onEnded = vi.fn();
    cam.onEnded = onEnded;
    await expect(cam.start()).resolves.toBe(true);
    cam.stop();
    expect(onEnded).not.toHaveBeenCalled();
    expect(cam.state).toBe("idle");
  });

  it("外部原因真的結束串流時，仍標示 ended 並通知介面", async () => {
    const { endUnexpectedly } = cameraFixture();
    const cam = createCameraManager();
    const onEnded = vi.fn();
    cam.onEnded = onEnded;
    await cam.start();
    endUnexpectedly();
    expect(cam.state).toBe("ended");
    expect(onEnded).toHaveBeenCalledOnce();
  });
});
