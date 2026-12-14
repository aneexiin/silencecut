// Pure PCM operations. All ranges are half-open and measured in sample frames.
const Silence = (() => {
  function analyze(channels, rate) {
    const length = channels[0].length, hop = Math.round(rate / 100)
    const levels = new Float32Array(Math.ceil(length / hop))
    for (let i = 0; i < levels.length; i++) {
      const start = i * hop, end = Math.min(start + hop, length)
      for (const data of channels) {
        let power = 0
        for (let j = start; j < end; j++) power += data[j] ** 2
        levels[i] = Math.max(levels[i], Math.sqrt(power / (end - start)))
      }
    }
    return {levels, hop, length, rate}
  }

  function pauses({levels, hop, length, rate}, db, minimum, keep) {
    let start = 0, active = false
    const cuts = [], gate = 10 ** (db / 20)
    const padding = Math.round(rate * keep / 2000)
    for (let i = 0; i < levels.length; i++) {
      if (levels[i] < gate) continue
      const end = i * hop
      if (active && end - start >= Math.round(minimum * rate / 1000)
          && end - start > 2 * padding) {
        cuts.push({a:start + padding, b:end - padding})
      }
      active = true
      start = end + hop
    }
    // Never eat the intro, tail, or an entirely quiet recording.
    return cuts
  }

  function render(src, cuts, rate) {
    const length = src.length - cuts.reduce((n,c) => n + c.b - c.a, 0)
    const out = new Float32Array(length)
    let input = 0, output = 0
    for (const {a,b} of [...cuts, {a:src.length,b:src.length}]) {
      const size = a - input
      out.set(src.subarray(input,a), output)
      const fade = Math.min(Math.round(rate * .004), Math.floor(size / 2))
      for (let i = 0; i < fade; i++) {
        if (input) out[output+i] *= i / fade
        if (a < src.length) out[output+size-i-1] *= i / fade
      }
      input = b
      output += size
    }
    return out
  }

  function wav(channels, rate) {
    const n = channels.length, size = channels[0].length * n * 2
    const out = new ArrayBuffer(size + 44), view = new DataView(out)
    const label = (offset, text) => [...text].forEach((c,i)=>view.setUint8(offset+i,c.charCodeAt(0)))
    const u32 = (i,v) => view.setUint32(i,v,true)
    const u16 = (i,v) => view.setUint16(i,v,true)
    label(0,'RIFF'); u32(4,size+36); label(8,'WAVEfmt '); u32(16,16)
    u16(20,1); u16(22,n); u32(24,rate); u32(28,rate*n*2)
    u16(32,n*2); u16(34,16); label(36,'data'); u32(40,size)
    let k=44
    for (let i=0; i<channels[0].length; i++) for (const ch of channels) {
      const v=Math.max(-1,Math.min(1,ch[i]))
      view.setInt16(k,Math.round(v*(v<0?32768:32767)),true); k+=2
    }
    return out
  }
  return {analyze,pauses,render,wav}
})()
if (typeof module !== 'undefined') module.exports = Silence

