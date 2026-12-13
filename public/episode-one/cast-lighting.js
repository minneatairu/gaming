export function createCastLighting(THREE, rimStrength) {
    // One view-space directional fill for the cast. Camera layers alone cannot
    // isolate lights from the floor and Venus in a single Three.js render pass.
    const castFill = { value: new THREE.Color(0xfff6ed).multiplyScalar(1.4) };
    const filledMaterials = new WeakSet();
    function applyCastFill(model) {
        model.traverse(node => {
            if (!node.isMesh) return;
            for (const finish of [node.material].flat()) {
                if (!finish?.isMeshStandardMaterial || filledMaterials.has(finish)) continue;
                filledMaterials.add(finish);
                const compile = finish.onBeforeCompile;
                const key = finish.customProgramCacheKey();
                finish.customProgramCacheKey = () => key + '-cast-fill';
                finish.onBeforeCompile = function(shader, renderer) {
                    compile.call(this, shader, renderer);
                    shader.uniforms.castFillColor = castFill;
                    shader.fragmentShader = 'uniform vec3 castFillColor;\n' + shader.fragmentShader.replace(
                        '#include <lights_fragment_begin>',
                        `#include <lights_fragment_begin>
                        IncidentLight castFillLight;
                        castFillLight.color = castFillColor;
                        castFillLight.direction = normalize(vec3(-0.2, 0.35, 1.0));
                        castFillLight.visible = true;
                        RE_Direct(castFillLight, geometryPosition, geometryNormal, geometryViewDir,
                                  geometryClearcoatNormal, material, reflectedLight);`
                    );
                };
            }
        });
    }

    function applyRimGlow(material, colorHex) {
        material.onBeforeCompile = (shader) => {
            shader.uniforms.rimStrength = rimStrength;
            shader.uniforms.rimColor = { value: new THREE.Color(colorHex) };

            shader.vertexShader = shader.vertexShader.replace(
                '#include <common>',
                `#include <common>
                 varying vec3 vRimNormal;
                 varying vec3 vRimViewPosition;`
            );

            shader.vertexShader = shader.vertexShader.replace(
                '#include <fog_vertex>',
                `#include <fog_vertex>
                 vRimNormal = normalize(normalMatrix * normal);
                 vec4 rimWorldPosition = modelMatrix * vec4(position, 1.0);
                 vRimViewPosition = normalize(cameraPosition - rimWorldPosition.xyz);`
            );

            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <common>',
                `#include <common>
                 uniform float rimStrength;
                 uniform vec3 rimColor;
                 varying vec3 vRimNormal;
                 varying vec3 vRimViewPosition;`
            );

            shader.fragmentShader = shader.fragmentShader.replace(
                '#include <dithering_fragment>',
                `#include <dithering_fragment>
                 float rimDot = 1.0 - max(dot(vRimViewPosition, vRimNormal), 0.0);
                 float rimAmount = smoothstep(0.2, 1.0, rimDot);
                 rimAmount = pow(rimAmount, 2.0) * 1.2;
                 gl_FragColor.rgb += rimColor * rimAmount * rimStrength;`
            );
        };
    }

    return { applyCastFill, applyRimGlow };
}
