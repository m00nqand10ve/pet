import * as T from 'three';

// One depth-aware pass for a soft backdrop. Keep the whole cat in the sharp range.
export function lens(canvas, camera) {
  const renderer=new T.WebGLRenderer({canvas,alpha:false,antialias:false,powerPreference:'high-performance'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  const gl=renderer.getContext(),debug=gl.getExtension('WEBGL_debug_renderer_info');
  const cpu=debug && /swiftshader|llvmpipe|software/i.test(gl.getParameter(debug.UNMASKED_RENDERER_WEBGL));
  const small=matchMedia('(pointer: coarse)').matches && innerWidth<1024;
  const buffer=new T.WebGLRenderTarget(16,16,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType,
    samples:0,
    depthTexture:new T.DepthTexture(16,16,T.UnsignedIntType),
  });
  const uniforms={
    image:{value:buffer.texture},depth:{value:buffer.depthTexture},
    clip:{value:new T.Vector2(camera.near,camera.far)},
    px:{value:new T.Vector2()}, focus:{value:.79},
  };
  const pass=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,
    vertexShader:`varying vec2 coord;
      void main(){ coord=uv; gl_Position=vec4(position.xy,0.,1.); }`,
    fragmentShader:`varying vec2 coord;
      uniform sampler2D image, depth;
      uniform vec2 clip,px;
      uniform float focus;
      void main(){
        vec2 v=coord;
        float z=clip.x*clip.y/(clip.y-texture2D(depth,v).x*(clip.y-clip.x));
        float coc=smoothstep(.19,.92,z-focus)*.012 + smoothstep(.23,.61,focus-z)*.004;
        vec3 c=texture2D(image,v).rgb;
        if(coc>.0003){
          vec2 q=vec2(0.,1.);
          for(int j=0;j<19;j++){
            q=mat2(-.73737,.67549,-.67549,-.73737)*q;
            c+=texture2D(image,v+q*px*coc*sqrt((float(j)+.5)/19.)).rgb;
          }
          c*=.05;
        }
        c*=1.03-.33*dot(v-.5,v-.5);
        c+=vec3(.01,.005,.002);
        // Warm toe and a soft shoulder on sunlit whites.
        vec3 hi=max(vec3(0.),c-.72);
        c=min(vec3(.72),c)+hi/(1.+3.55*hi);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
        float grain=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        gl_FragColor.rgb+=(grain-.5)*.018;
      }`,
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),pass);
  quad.frustumCulled=false;
  const ortho=new T.OrthographicCamera(-1,1,1,-1,0,1);
  function resize() {
    const w=innerWidth,h=innerHeight;
    const dpr=Math.min(devicePixelRatio,1.65,Math.sqrt((cpu?.72e6:2.1e6)/(w*h)));
    renderer.setSize(Math.round(w*dpr),Math.round(h*dpr),false);
    buffer.setSize(canvas.width,canvas.height);
    camera.aspect=w/h;camera.updateProjectionMatrix();
    uniforms.px.value.set(h/w,1);
  }
  resize(); window.addEventListener('resize',resize);
  return {
    cpu,small,
    warm(scene){
      renderer.setRenderTarget(buffer);
      const ready=renderer.compileAsync(scene,camera);
      renderer.setRenderTarget(null);
      return ready;
    },
    render(scene,distance) {
      uniforms.focus.value=distance;
      renderer.setRenderTarget(buffer);renderer.render(scene,camera);
      renderer.setRenderTarget(null);renderer.render(quad,ortho);
    }
  };
}
