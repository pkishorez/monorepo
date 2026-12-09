# Adds the HybridWidgets extension, which draws the Live Activity, to the
# app's Xcode project, once: Apple lets a widget live only in a target of
# its own, which no package can add. Its code stays in this plugin's
# ios/Widget and ios/Shared. Run again, it changes nothing.
#
#   ruby scripts/add-widget-target.rb ../../ios/App/App.xcodeproj
require 'xcodeproj'
require 'pathname'

NAME = 'HybridWidgets'
project_path = ARGV.fetch(0)
project = Xcodeproj::Project.open(project_path)
app = project.targets.find { |target| target.name == 'App' } or abort 'No App target.'

if project.targets.any? { |target| target.name == NAME }
  puts "#{NAME} is already in #{project_path}."
  exit
end

project_dir = Pathname(File.expand_path(File.dirname(project_path)))
ios_dir = Pathname(File.expand_path('../ios', __dir__))
from_project = ios_dir.relative_path_from(project_dir).to_s

app_settings = app.build_configurations.first.build_settings
extension = project.new_target(:app_extension, NAME, :ios, '16.2', nil, :swift)
extension.build_configurations.each do |config|
  config.build_settings.merge!(
    'PRODUCT_NAME' => NAME,
    'PRODUCT_BUNDLE_IDENTIFIER' => "#{app_settings['PRODUCT_BUNDLE_IDENTIFIER']}.#{NAME}",
    'INFOPLIST_FILE' => "#{from_project}/Widget/Info.plist",
    'GENERATE_INFOPLIST_FILE' => 'YES',
    'INFOPLIST_KEY_CFBundleDisplayName' => 'Hybrid',
    'MARKETING_VERSION' => app_settings['MARKETING_VERSION'],
    'CURRENT_PROJECT_VERSION' => app_settings['CURRENT_PROJECT_VERSION'],
    'DEVELOPMENT_TEAM' => app_settings['DEVELOPMENT_TEAM'],
    'CODE_SIGN_STYLE' => 'Automatic',
    'SWIFT_VERSION' => '5.0',
    'TARGETED_DEVICE_FAMILY' => '1,2',
    'IPHONEOS_DEPLOYMENT_TARGET' => '16.2',
    'SKIP_INSTALL' => 'YES',
    'LD_RUNPATH_SEARCH_PATHS' => ['$(inherited)', '@executable_path/Frameworks', '@executable_path/../../Frameworks'],
  )
end

group = project.main_group.new_group(NAME, from_project)
sources = ['Widget/HybridWidgets.swift', 'Shared/TimerAttributes.swift'].map { |path| group.new_file(path) }
group.new_file('Widget/Info.plist')
extension.add_file_references(sources)
extension.add_system_frameworks(%w[WidgetKit SwiftUI ActivityKit])

embed = app.copy_files_build_phases.find { |phase| phase.name == 'Embed Foundation Extensions' } ||
        app.new_copy_files_build_phase('Embed Foundation Extensions')
embed.symbol_dst_subfolder_spec = :plug_ins
embed.add_file_reference(extension.product_reference).settings = { 'ATTRIBUTES' => ['RemoveHeaderMirrorOnCopy'] }
app.add_dependency(extension)

project.save
puts "Added #{NAME} to #{project_path}."
