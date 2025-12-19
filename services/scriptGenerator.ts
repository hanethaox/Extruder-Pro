
import { ScriptConfig } from '../types';

export const generateBlenderScript = (config: ScriptConfig): string => {
  const { extrusionDepth, targetZ, useFixedBaseline, detachSides, applySideMaterial } = config;

  const pyBool = (val: boolean) => val ? "True" : "False";

  return `bl_info = {
    "name": "Extruder Pro",
    "author": "Earthcape",
    "version": (2, 6),
    "blender": (4, 1, 0),
    "location": "View3D > Sidebar > Extruder",
    "description": "Batch extrude boundaries, detach sides, and auto-assign UV mapped material correctly.",
    "category": "Mesh",
}

import bpy
import bmesh

def get_or_create_side_material():
    mat_name = "侧面"
    mat = bpy.data.materials.get(mat_name)
    if mat is None:
        mat = bpy.data.materials.new(name=mat_name)
        mat.use_nodes = True
        nodes = mat.node_tree.nodes
        links = mat.node_tree.links
        for n in nodes: nodes.remove(n)
        output = nodes.new(type='ShaderNodeOutputMaterial')
        bsdf = nodes.new(type='ShaderNodeBsdfPrincipled')
        tex_node = nodes.new(type='ShaderNodeTexImage')
        output.location = (400, 0)
        bsdf.location = (100, 0)
        tex_node.location = (-200, 0)
        links.new(bsdf.outputs['BSDF'], output.inputs['Surface'])
        links.new(tex_node.outputs['Color'], bsdf.inputs['Base Color'])
    return mat

class MESH_OT_boundary_extrude_align(bpy.types.Operator):
    """一键批量挤出对齐：修复批处理逻辑与 UV 投影隔离"""
    bl_idname = "mesh.boundary_extrude_align"
    bl_label = "Execute Extruder Pro"
    bl_options = {'REGISTER', 'UNDO'}

    @classmethod
    def poll(cls, context):
        return (len(context.selected_objects) > 0)

    def setup_uvs(self, context, obj):
        # 严格隔离：仅对侧面物体进行投影
        bpy.ops.object.select_all(action='DESELECT')
        obj.select_set(True)
        context.view_layer.objects.active = obj
        
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        
        # 立方体投影
        bpy.ops.uv.cube_project(cube_size=1.0, correct_aspect=True, scale_to_bounds=True)
        
        # 缩放 UV V轴为 0.5
        bm = bmesh.from_edit_mesh(obj.data)
        uv_layer = bm.loops.layers.uv.verify()
        for face in bm.faces:
            for loop in face.loops:
                loop[uv_layer].uv.y *= 0.5
        
        bmesh.update_edit_mesh(obj.data)
        bpy.ops.object.mode_set(mode='OBJECT')

    def execute(self, context):
        scene = context.scene
        # 预先获取需要处理的所有网格，并清除当前选择，避免干扰
        target_meshes = [obj for obj in context.selected_objects if obj.type == 'MESH']
        
        if not target_meshes:
            self.report({'ERROR'}, "未选中任何网格对象！")
            return {'CANCELLED'}

        # 记录原始模式
        raw_mode = context.mode
        original_active = context.active_object
        
        side_mat = get_or_create_side_material() if scene.bext_apply_side_mat else None

        # 进入物体模式进行批量逻辑分发
        if bpy.context.object and bpy.context.object.mode != 'OBJECT':
            bpy.ops.object.mode_set(mode='OBJECT')

        for target_obj in target_meshes:
            # 1. 确保仅选中当前正在处理的对象
            bpy.ops.object.select_all(action='DESELECT')
            target_obj.select_set(True)
            context.view_layer.objects.active = target_obj
            
            # 2. 进入编辑模式
            bpy.ops.object.mode_set(mode='EDIT')
            me = target_obj.data
            bm = bmesh.from_edit_mesh(me)
            bm.faces.ensure_lookup_table()

            # 自动全选逻辑
            selected_faces = [f for f in bm.faces if f.select]
            if not selected_faces:
                for f in bm.faces: f.select = True
                selected_faces = bm.faces[:]
                bmesh.update_edit_mesh(me)

            # 计算边界边
            all_edges = set()
            for f in selected_faces:
                for e in f.edges: all_edges.add(e)
            boundary_edges = [e for e in all_edges if sum(1 for f in e.link_faces if f.select) == 1]

            if not boundary_edges:
                bpy.ops.object.mode_set(mode='OBJECT')
                continue

            # 3. 挤出
            res = bmesh.ops.extrude_edge_only(bm, edges=boundary_edges)
            new_geom = res['geom']
            new_verts = [v for v in new_geom if isinstance(v, bmesh.types.BMVert)]
            new_faces = [f for f in new_geom if isinstance(f, bmesh.types.BMFace)]

            # 4. 对齐
            if scene.bext_use_absolute:
                z_val = scene.bext_target_z / 1000.0
                for v in new_verts: v.co.z = z_val
            else:
                d_val = scene.bext_depth / 1000.0
                for v in new_verts: v.co.z -= d_val
                if new_verts:
                    min_z = min(v.co.z for v in new_verts)
                    for v in new_verts: v.co.z = min_z

            # 5. 分离逻辑
            if scene.bext_detach_sides and new_faces:
                # 只选中新生成的面进行分离
                for f in bm.faces: f.select = False
                for f in new_faces: f.select = True
                bmesh.update_edit_mesh(me)
                
                # 执行分离
                bpy.ops.mesh.separate(type='SELECTED')
                bpy.ops.object.mode_set(mode='OBJECT')
                
                # 识别新分离出来的物体
                # 分离后，通常新物体会被选中
                side_obj = None
                for s_obj in context.selected_objects:
                    if s_obj != target_obj:
                        side_obj = s_obj
                        break
                
                if side_obj:
                    side_obj.name = f"{target_obj.name}_S"
                    # 给分离后的物体赋材质
                    if side_mat:
                        if side_mat.name not in side_obj.data.materials:
                            side_obj.data.materials.append(side_mat)
                        # 设置材质索引为新材质
                        mat_idx = side_obj.data.materials.find(side_mat.name)
                        for f in side_obj.data.polygons:
                            f.material_index = mat_idx
                        
                        # 仅对分离后的物体进行 UV 投影
                        self.setup_uvs(context, side_obj)
            else:
                bmesh.update_edit_mesh(me)
                bpy.ops.object.mode_set(mode='OBJECT')

        # 恢复初始状态
        if original_active:
            context.view_layer.objects.active = original_active
        
        # 尝试恢复模式
        try:
            if raw_mode == 'EDIT_MESH': bpy.ops.object.mode_set(mode='EDIT')
            elif raw_mode == 'OBJECT': bpy.ops.object.mode_set(mode='OBJECT')
        except:
            pass

        self.report({'INFO'}, f"完成！处理了 {len(target_meshes)} 个对象。")
        return {'FINISHED'}

class VIEW3D_PT_boundary_extrude_panel(bpy.types.Panel):
    bl_label = "Extruder Pro (v2.6)"
    bl_idname = "VIEW3D_PT_boundary_extrude"
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'UI'
    bl_category = 'Extruder'

    def draw(self, context):
        layout = self.layout
        scene = context.scene
        
        if not hasattr(scene, "bext_use_absolute"):
            layout.label(text="Initializing...", icon='INFO')
            return

        col = layout.column(align=True)
        col.prop(scene, "bext_use_absolute", text="Use Absolute Z", toggle=True)
        col.separator()
        
        box = col.box()
        if scene.bext_use_absolute:
            box.prop(scene, "bext_target_z", text="Z Baseline (mm)")
        else:
            box.prop(scene, "bext_depth", text="Extrude Depth (mm)")
        
        col.separator()
        col.prop(scene, "bext_detach_sides", text="Detach Side Faces (_S)", icon='MOD_SOLIDIFY')
        if scene.bext_detach_sides:
            col.prop(scene, "bext_apply_side_mat", text="Apply '侧面' Material", icon='MATERIAL')
            
        col.separator()
        op_text = "Batch Execute" if len(context.selected_objects) > 1 else "Execute"
        col.operator("mesh.boundary_extrude_align", text=op_text, icon='PLAY')

def register():
    bpy.utils.register_class(MESH_OT_boundary_extrude_align)
    bpy.utils.register_class(VIEW3D_PT_boundary_extrude_panel)
    bpy.types.Scene.bext_depth = bpy.props.FloatProperty(name="Depth", default=${extrusionDepth}, min=0.0)
    bpy.types.Scene.bext_target_z = bpy.props.FloatProperty(name="Target Z", default=${targetZ})
    bpy.types.Scene.bext_use_absolute = bpy.props.BoolProperty(name="Use Absolute", default=${pyBool(useFixedBaseline)})
    bpy.types.Scene.bext_detach_sides = bpy.props.BoolProperty(name="Detach Sides", default=${pyBool(detachSides)})
    bpy.types.Scene.bext_apply_side_mat = bpy.props.BoolProperty(name="Apply Side Mat", default=${pyBool(applySideMaterial)})

def unregister():
    del bpy.types.Scene.bext_depth
    del bpy.types.Scene.bext_target_z
    del bpy.types.Scene.bext_use_absolute
    del bpy.types.Scene.bext_detach_sides
    del bpy.types.Scene.bext_apply_side_mat
    bpy.utils.unregister_class(VIEW3D_PT_boundary_extrude_panel)
    bpy.utils.unregister_class(MESH_OT_boundary_extrude_align)

if __name__ == "__main__":
    register()
`;
};
