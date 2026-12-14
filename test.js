const test = require('node:test')
const assert = require('node:assert/strict')
const {analyze, pauses, render, wav} = require('./audio')
const track = () => new Float32Array(4000).fill(.5,1000,1500).fill(.5,2500,3000)
const detect = (...channels) => pauses(analyze(channels,1000),-36,550,180)

test('preserves leading and trailing silence and keeps 180ms', () => {
  assert.deepEqual(detect(track()), [{a:1590,b:2410}])
  assert.deepEqual(detect(new Float32Array(4000)), [])
})
test('keeps short gaps and speech on the second channel', () => {
  assert.deepEqual(detect(track().fill(.5,1500,2000)), [])
  assert.deepEqual(detect(track(),new Float32Array(4000).fill(.2,1500,2500)), [])
})
test('fades edges without changing duration or source', () => {
  const x = new Float32Array(100).fill(1)
  const y = render(x,[{a:20,b:40}],1000)
  assert.equal(y.length,80)
  assert.deepEqual([y[0],y[19],y[20],y[79]], [1,0,0,1])
  assert.equal(x[19],1)
  assert.deepEqual(render(x,[],1000),x)
})
test('stereo PCM header and interleaving', () => {
  const data = Buffer.from(wav([[1,0],[-1,.5]],48000))
  assert.equal(data.toString('ascii',0,4),'RIFF')
  assert.equal(data.readUInt32LE(24),48000)
  assert.equal(data.readUInt32LE(40),8)
  assert.deepEqual([44,46,48,50].map(i=>data.readInt16LE(i)),[32767,-32768,0,16384])
})
