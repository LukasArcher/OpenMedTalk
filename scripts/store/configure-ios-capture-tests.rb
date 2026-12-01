require 'xcodeproj'
require 'fileutils'

project_path = 'apps/mobile/ios/OpenMedTalk.xcodeproj'
project = Xcodeproj::Project.open(project_path)
app = project.targets.find { |target| target.name == 'OpenMedTalk' }
raise 'OpenMedTalk application target missing' unless app
raise 'Screenshot target already exists' if project.targets.any? { |target| target.name == 'StoreScreenshots' }

source_dir = File.expand_path('apps/mobile/ios/StoreScreenshots')
FileUtils.mkdir_p(source_dir)
FileUtils.cp('artifacts/ios-capture-tests/StoreScreenshots.swift', source_dir)
target = project.new_target(:ui_test_bundle, 'StoreScreenshots', :ios, '16.4')
target.add_dependency(app)
target.source_build_phase.add_file_reference(project.main_group.new_group('StoreScreenshots', 'StoreScreenshots').new_file('StoreScreenshots.swift'))
target.build_configurations.each do |config|
  config.build_settings.merge!({
    'PRODUCT_NAME' => 'StoreScreenshots',
    'PRODUCT_BUNDLE_IDENTIFIER' => 'org.openmedtalk.screenshots',
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'SWIFT_VERSION' => '5.0',
    'TEST_TARGET_NAME' => app.name,
    'TARGETED_DEVICE_FAMILY' => '1,2',
    'CODE_SIGNING_ALLOWED' => 'NO',
    'SWIFT_EMIT_LOC_STRINGS' => 'NO'
  })
end
project.root_object.attributes['TargetAttributes'] ||= {}
project.root_object.attributes['TargetAttributes'][target.uuid] = { 'TestTargetID' => app.uuid }
project.save
scheme = Xcodeproj::XCScheme.new
scheme.configure_with_targets(app, target, launch_target: true)
scheme.test_action.build_configuration = 'Release'
scheme.save_as(project_path, 'StoreScreenshots', true)
